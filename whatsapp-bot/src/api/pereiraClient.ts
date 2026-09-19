import { config } from "../config.js";

/**
 * Cliente del API pública de Pereira Unida (/api/public/v1/*). Es el único
 * camino soportado para leer/escribir datos del monorepo (ver README del
 * repo principal, sección "Notas de seguridad") — el bot nunca toca
 * Supabase directamente.
 *
 * Mismos valores que PUBLIC_API_VALID_CATEGORIES / PUBLIC_API_VALID_URGENCY
 * en lib/publicApi.ts del monorepo. Si cambian allá, actualizar acá.
 */
export const CATEGORIES = [
  "alimentos",
  "herramientas",
  "medicinas",
  "voluntariado",
  "otros",
  "herramientas_rescate",
  "conectividad_energia",
  "mascotas",
  "revision_ingenieria",
  "transporte_logistica",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const URGENCY_LEVELS = ["critico", "moderado", "atendido"] as const;
export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];

export interface PereiraApiError {
  error: { code: string; message: string };
}

export interface Ayuda {
  id: string;
  title: string;
  description: string;
  category: Category;
  urgent_level: UrgencyLevel;
  status: string;
  municipality: string;
  department: string | null;
  location_name: string;
  lat: number | null;
  lng: number | null;
  created_at: string;
}

export interface Acopio {
  id: string;
  name: string;
  address: string;
  description: string;
  municipality: string;
  department: string | null;
  supplies_needed: string[];
  supplies_surplus: string[];
  open_hours: string;
  contact: string;
  lat: number | null;
  lng: number | null;
}

export interface EmergencyHotline {
  label: string;
  number: string;
}

/** Resultado uniforme: nunca tira excepción por un error de negocio (400,
 * 401, etc) — el agente de IA necesita ver ese error para poder corregirse
 * o pedirle más datos al usuario, no un throw que corte la conversación. */
export type ApiResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string };

async function request<T>(
  path: string,
  init: RequestInit & { authenticated?: boolean } = {}
): Promise<ApiResult<T>> {
  const { authenticated = true, headers, ...rest } = init;
  try {
    const res = await fetch(`${config.pereiraApiBaseUrl}${path}`, {
      ...rest,
      headers: {
        ...(authenticated ? { Authorization: `Bearer ${config.pereiraApiKey}` } : {}),
        ...(rest.body ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      const err = (body as Partial<PereiraApiError> | null)?.error;
      return {
        ok: false,
        code: err?.code ?? "unknown_error",
        message: err?.message ?? `Error ${res.status} al llamar a Pereira Unida.`,
      };
    }
    return { ok: true, data: body as T };
  } catch (err) {
    return {
      ok: false,
      code: "network_error",
      message: err instanceof Error ? err.message : "No se pudo conectar con Pereira Unida.",
    };
  }
}

export function listAyudas(params: {
  municipio?: string;
  categoria?: string;
  limit?: number;
}): Promise<ApiResult<{ data: Ayuda[]; count: number }>> {
  const qs = new URLSearchParams();
  if (params.municipio) qs.set("municipio", params.municipio);
  if (params.categoria) qs.set("categoria", params.categoria);
  qs.set("estado", "activo");
  qs.set("limit", String(params.limit ?? 15));
  return request(`/api/public/v1/ayudas?${qs.toString()}`);
}

export function createAyuda(body: {
  title: string;
  description: string;
  category: Category;
  urgent_level: UrgencyLevel;
  municipality: string;
  department?: string;
  location_name: string;
  lat: number;
  lng: number;
  contact_phone: string;
}): Promise<ApiResult<{ data: Ayuda }>> {
  return request("/api/public/v1/ayudas", { method: "POST", body: JSON.stringify(body) });
}

export function listAcopio(params: {
  municipio?: string;
  limit?: number;
}): Promise<ApiResult<{ data: Acopio[]; count: number }>> {
  const qs = new URLSearchParams();
  if (params.municipio) qs.set("municipio", params.municipio);
  qs.set("limit", String(params.limit ?? 15));
  return request(`/api/public/v1/acopio?${qs.toString()}`);
}

export function createAcopio(body: {
  name: string;
  address: string;
  description?: string;
  municipality: string;
  department?: string;
  supplies_needed?: string[];
  open_hours?: string;
  contact: string;
  lat: number;
  lng: number;
}): Promise<ApiResult<{ data: Acopio }>> {
  return request("/api/public/v1/acopio", { method: "POST", body: JSON.stringify(body) });
}

/** Sin API key: es el mismo kit que usa la PWA para el modo sin conexión. */
export function getEmergencyHotlines(): Promise<
  ApiResult<{ hotlines: EmergencyHotline[]; points: unknown[] }>
> {
  return request("/api/offline-kit", { authenticated: false });
}

/** Sin API key: mismo geocoder que usa la app (OpenStreetMap/Nominatim). */
export function geocodeAddress(
  query: string
): Promise<ApiResult<{ lat: number | null; lng: number | null; displayName?: string }>> {
  const qs = new URLSearchParams({ q: query });
  return request(`/api/geocode?${qs.toString()}`, { authenticated: false });
}
