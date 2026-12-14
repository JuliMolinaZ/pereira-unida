import { APP_CLOSED, CLOSED_MESSAGE } from "@/lib/closure";
import { tryCreateServerSupabaseClient } from "@/lib/supabase/server";
import { getPrivilegedSupabaseOrError } from "@/lib/supabase/privileged";
import {
  checkPublicApiAuth,
  checkPublicApiRateLimit,
  parsePublicLimit,
  publicApiError,
  rateLimitHeaders,
  toPublicAcopio,
  normalizePublicSupplyList,
  type CreateAcopioBody,
} from "@/lib/publicApi";
import { sanitizeFreeText } from "@/lib/sanitize";
import { DEFAULT_DEPARTMENT, inColombia, isKnownCityName } from "@/lib/regions";
import type { CollectionPoint } from "@/lib/types";

export const dynamic = "force-dynamic";

function normalizeRow(row: Record<string, unknown>): CollectionPoint {
  return {
    ...(row as unknown as CollectionPoint),
    supplies_needed: normalizePublicSupplyList(row.supplies_needed),
    supplies_surplus: normalizePublicSupplyList(row.supplies_surplus),
    description: typeof row.description === "string" ? row.description : "",
    photo_urls: Array.isArray(row.photo_urls) ? (row.photo_urls as string[]) : [],
  };
}

/**
 * GET /api/public/v1/acopio — centros de acopio (id, ubicación, qué le
 * falta/sobra). Requiere API key. A diferencia de /ayudas y /ayudantes, acá
 * `contact` sí viaja en la respuesta a propósito: ver la nota en
 * `toPublicAcopio`.
 */
export async function GET(request: Request) {
  const auth = checkPublicApiAuth(request);
  if (!auth.ok) {
    return publicApiError(auth.code, auth.error, auth.status);
  }
  const rl = checkPublicApiRateLimit(request, "acopio");
  if (!rl.allowed) {
    return publicApiError(
      "rate_limited",
      "Demasiadas solicitudes. Probá de nuevo en un minuto.",
      429,
      rateLimitHeaders(rl)
    );
  }

  const client = tryCreateServerSupabaseClient();
  if (!client) {
    return publicApiError(
      "not_configured",
      "Supabase no está configurado en el servidor.",
      503,
      rateLimitHeaders(rl)
    );
  }

  const url = new URL(request.url);
  const municipio = url.searchParams.get("municipio");
  const limit = parsePublicLimit(url.searchParams.get("limit"));

  let query = client.from("collection_points").select("*").order("name", { ascending: true }).limit(limit);
  if (municipio) query = query.eq("municipality", municipio);

  const { data, error } = await query;
  if (error) {
    return publicApiError("upstream_error", error.message, 502, rateLimitHeaders(rl));
  }

  const rows = ((data ?? []) as Record<string, unknown>[]).map(normalizeRow);

  return Response.json(
    {
      data: rows.map(toPublicAcopio),
      count: rows.length,
      generated_at: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "private, no-store", ...rateLimitHeaders(rl) } }
  );
}

/**
 * POST /api/public/v1/acopio — registra un centro de acopio nuevo desde una
 * app aliada (misma API key que el GET). Mismo modelo de confianza que
 * POST /ayudas: anónimo + rate limit + validación, visible de inmediato,
 * sin cola de moderación (equivalente a publicar desde la web con
 * ACOPIO_PIN salteado por Turnstile).
 */
export async function POST(request: Request) {
  if (APP_CLOSED) {
    return Response.json({ error: { code: "closed", message: CLOSED_MESSAGE } }, { status: 410 });
  }
  const auth = checkPublicApiAuth(request);
  if (!auth.ok) {
    return publicApiError(auth.code, auth.error, auth.status);
  }
  const rl = checkPublicApiRateLimit(request, "acopio:post", 20, 60_000);
  if (!rl.allowed) {
    return publicApiError(
      "rate_limited",
      "Demasiados envíos. Probá de nuevo en un minuto.",
      429,
      rateLimitHeaders(rl)
    );
  }

  let body: Partial<CreateAcopioBody>;
  try {
    body = (await request.json()) as Partial<CreateAcopioBody>;
  } catch {
    return publicApiError("invalid_json", "El body debe ser JSON válido.", 400, rateLimitHeaders(rl));
  }

  const name = sanitizeFreeText(String(body.name ?? "").trim());
  const address = sanitizeFreeText(String(body.address ?? "").trim());
  const description = sanitizeFreeText(String(body.description ?? "").trim());
  const municipality = String(body.municipality ?? "").trim();
  const department = String(body.department ?? DEFAULT_DEPARTMENT).trim() || DEFAULT_DEPARTMENT;
  const suppliesNeeded = normalizePublicSupplyList(body.supplies_needed);
  const suppliesSurplus = normalizePublicSupplyList(body.supplies_surplus);
  const openHours = String(body.open_hours ?? "").trim();
  const contact = String(body.contact ?? "").trim();
  const lat = Number(body.lat);
  const lng = Number(body.lng);

  if (!name) {
    return publicApiError("invalid_name", "name es obligatorio.", 400, rateLimitHeaders(rl));
  }
  if (!address) {
    return publicApiError("invalid_address", "address es obligatorio.", 400, rateLimitHeaders(rl));
  }
  if (!isKnownCityName(municipality)) {
    return publicApiError("invalid_municipality", "municipality inválido.", 400, rateLimitHeaders(rl));
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inColombia(lat, lng)) {
    return publicApiError(
      "invalid_coordinates",
      "lat/lng son obligatorios y deben estar dentro de Colombia.",
      400,
      rateLimitHeaders(rl)
    );
  }
  if (contact.replace(/\D/g, "").length < 7) {
    return publicApiError("invalid_contact", "contact debe ser un WhatsApp o teléfono válido.", 400, rateLimitHeaders(rl));
  }

  const sb = getPrivilegedSupabaseOrError();
  if (!sb.client) {
    return publicApiError("not_configured", sb.error, 503, rateLimitHeaders(rl));
  }

  const payload = {
    name: name.slice(0, 160),
    address: address.slice(0, 200),
    description: description.slice(0, 500),
    municipality,
    department,
    supplies_needed: suppliesNeeded,
    supplies_surplus: suppliesSurplus,
    open_hours: openHours.slice(0, 80),
    contact: contact.slice(0, 80),
    photo_urls: [] as string[],
    lat,
    lng,
  };

  let { data, error } = await sb.client.from("collection_points").insert(payload).select().single();
  if (error && /department/i.test(error.message) && /column/i.test(error.message)) {
    const { department: _department, ...withoutDepartment } = payload;
    ({ data, error } = await sb.client.from("collection_points").insert(withoutDepartment).select().single());
  }
  if (error && /photo_urls|description/i.test(error.message)) {
    const { photo_urls: _photos, description: _desc, ...withoutExtras } = payload;
    ({ data, error } = await sb.client.from("collection_points").insert(withoutExtras).select().single());
  }
  if (error && /supplies_surplus/i.test(error.message)) {
    const { supplies_surplus: _surplus, photo_urls: _photos2, description: _desc2, ...minimal } = payload;
    ({ data, error } = await sb.client.from("collection_points").insert(minimal).select().single());
  }

  if (error) {
    return publicApiError("insert_failed", error.message, 502, rateLimitHeaders(rl));
  }

  return Response.json(
    { data: toPublicAcopio(normalizeRow(data as Record<string, unknown>)) },
    { status: 201, headers: { "Cache-Control": "no-store", ...rateLimitHeaders(rl) } }
  );
}
