import type OpenAI from "openai";
import {
  CATEGORIES,
  URGENCY_LEVELS,
  createAcopio,
  createAyuda,
  geocodeAddress,
  getEmergencyHotlines,
  listAcopio,
  listAyudas,
  type Category,
  type UrgencyLevel,
} from "../api/pereiraClient.js";

export const TOOL_DEFINITIONS: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "buscar_necesidades_activas",
      description: "Lista pedidos de ayuda activos en Pereira Unida. Usalo cuando pregunten qué necesidades hay, en qué categoría, o en qué barrio/municipio.",
      parameters: {
        type: "object",
        properties: {
          municipio: { type: "string", description: "Municipio exacto, ej. Pereira o Dosquebradas. Opcional." },
          categoria: { type: "string", enum: CATEGORIES as unknown as string[], description: "Opcional." },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "buscar_puntos_acopio",
      description: "Lista centros de acopio: dirección, horario, contacto y qué le falta/sobra a cada uno.",
      parameters: {
        type: "object",
        properties: {
          municipio: { type: "string", description: "Municipio exacto. Opcional." },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "protocolo_emergencia",
      description: "Devuelve las líneas oficiales de emergencia (Cruz Roja, Bomberos, Defensa Civil). Usalo siempre que alguien describa una emergencia real o pregunte a quién llamar.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "reportar_necesidad",
      description: "Crea un pedido de ayuda nuevo, visible de inmediato en Pereira Unida. Solo llamala después de que la persona confirmó el resumen.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Resumen corto, ej. 'Familia sin agua potable'." },
          description: { type: "string", description: "Detalle: cuántas personas, qué hace falta, accesibilidad del lugar." },
          category: { type: "string", enum: CATEGORIES as unknown as string[] },
          urgent_level: { type: "string", enum: URGENCY_LEVELS as unknown as string[] },
          municipality: { type: "string", description: "Municipio exacto, ej. Pereira." },
          location_text: { type: "string", description: "Barrio o dirección en texto. Omitilo si ya tenés lat/lng de una ubicación compartida por WhatsApp." },
          contact_phone: { type: "string", description: "Opcional: solo si la persona pide usar un número distinto al suyo." },
        },
        required: ["title", "description", "category", "municipality"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "registrar_punto_acopio",
      description: "Crea un centro de acopio nuevo, visible de inmediato. Solo llamala después de que la persona confirmó el resumen.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Nombre del centro, ej. 'Parroquia San José'." },
          address: { type: "string" },
          municipality: { type: "string", description: "Municipio exacto." },
          location_text: { type: "string", description: "Barrio o dirección en texto, si no hay ubicación compartida por WhatsApp." },
          open_hours: { type: "string", description: "Opcional." },
          supplies_needed: { type: "array", items: { type: "string" }, description: "Opcional: qué le hace falta (ej. agua, cobijas)." },
          contact: { type: "string", description: "Opcional: solo si piden usar un número distinto al suyo." },
        },
        required: ["name", "address", "municipality"],
      },
    },
  },
];

export interface ToolContext {
  /** Dígitos del WhatsApp de quien escribe — se usa como contacto por defecto. */
  senderPhone: string;
  /** lat/lng si la persona compartió su ubicación de WhatsApp en este turno o el anterior. */
  sharedLocation: { lat: number; lng: number } | null;
}

async function resolveCoordinates(
  locationText: string | undefined,
  ctx: ToolContext
): Promise<{ lat: number; lng: number } | { error: string }> {
  if (ctx.sharedLocation) return ctx.sharedLocation;
  if (!locationText || locationText.trim().length < 3) {
    return { error: "Hace falta la ubicación: pedile a la persona que comparta su ubicación de WhatsApp (📎 → Ubicación) o un barrio/dirección más específico." };
  }
  const geo = await geocodeAddress(locationText);
  if (!geo.ok || geo.data.lat === null || geo.data.lng === null) {
    return { error: `No encontré '${locationText}' en el mapa. Pedile a la persona una dirección o barrio más específico, o que comparta su ubicación de WhatsApp.` };
  }
  return { lat: geo.data.lat, lng: geo.data.lng };
}

/** Ejecuta una tool call y devuelve el string que se le manda de vuelta al
 * modelo como resultado (nunca tira: los errores de negocio también son
 * texto para que el modelo los interprete). */
export async function runTool(
  name: string,
  rawArgs: string,
  ctx: ToolContext
): Promise<string> {
  const args = rawArgs ? JSON.parse(rawArgs) : {};

  switch (name) {
    case "buscar_necesidades_activas": {
      const res = await listAyudas({ municipio: args.municipio, categoria: args.categoria });
      if (!res.ok) return JSON.stringify({ error: res.message });
      return JSON.stringify(
        res.data.data.map((a) => ({
          title: a.title,
          description: a.description,
          category: a.category,
          urgent_level: a.urgent_level,
          municipality: a.municipality,
          location_name: a.location_name,
        }))
      );
    }

    case "buscar_puntos_acopio": {
      const res = await listAcopio({ municipio: args.municipio });
      if (!res.ok) return JSON.stringify({ error: res.message });
      return JSON.stringify(
        res.data.data.map((p) => ({
          name: p.name,
          address: p.address,
          municipality: p.municipality,
          open_hours: p.open_hours,
          contact: p.contact,
          supplies_needed: p.supplies_needed,
          supplies_surplus: p.supplies_surplus,
        }))
      );
    }

    case "protocolo_emergencia": {
      const res = await getEmergencyHotlines();
      if (!res.ok) return JSON.stringify({ error: res.message });
      return JSON.stringify({
        hotlines: res.data.hotlines,
        nota: "Línea única nacional de emergencias en Colombia: 123. Si hay riesgo de vida, llamá primero y después seguí reportando por acá.",
      });
    }

    case "reportar_necesidad": {
      const coords = await resolveCoordinates(args.location_text, ctx);
      if ("error" in coords) return JSON.stringify({ error: coords.error });
      const res = await createAyuda({
        title: args.title,
        description: args.description ?? "",
        category: args.category as Category,
        urgent_level: (args.urgent_level as UrgencyLevel) ?? "moderado",
        municipality: args.municipality,
        location_name: args.location_text ?? "Ubicación compartida por WhatsApp",
        lat: coords.lat,
        lng: coords.lng,
        contact_phone: args.contact_phone || ctx.senderPhone,
      });
      if (!res.ok) return JSON.stringify({ error: res.message, code: res.code });
      return JSON.stringify({ ok: true, id: res.data.data.id });
    }

    case "registrar_punto_acopio": {
      const coords = await resolveCoordinates(args.location_text, ctx);
      if ("error" in coords) return JSON.stringify({ error: coords.error });
      const res = await createAcopio({
        name: args.name,
        address: args.address,
        municipality: args.municipality,
        open_hours: args.open_hours,
        supplies_needed: args.supplies_needed,
        contact: args.contact || ctx.senderPhone,
        lat: coords.lat,
        lng: coords.lng,
      });
      if (!res.ok) return JSON.stringify({ error: res.message, code: res.code });
      return JSON.stringify({ ok: true, id: res.data.data.id });
    }

    default:
      return JSON.stringify({ error: `Tool desconocida: ${name}` });
  }
}
