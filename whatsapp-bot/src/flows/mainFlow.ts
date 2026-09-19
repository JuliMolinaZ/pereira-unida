import { EVENTS, addKeyword } from "@builderbot/bot";
import { handleMessage, type ConversationHistory } from "../ai/agent.js";

/** ctx.from de Baileys viene como dígitos (a veces con sufijos de grupo);
 * nos quedamos solo con los dígitos para usarlo como contact_phone. */
function digitsOnly(value: string): string {
  return String(value ?? "").replace(/\D/g, "");
}

interface StoredLocation {
  lat: number;
  lng: number;
}

/** Cuando comparten ubicación de WhatsApp, la guardamos en el state de esa
 * conversación para que el próximo mensaje de texto (reportar_necesidad /
 * registrar_punto_acopio) pueda usarla sin volver a preguntar. */
export const locationFlow = addKeyword(EVENTS.LOCATION).addAction(async (ctx, { state, flowDynamic }) => {
  const loc = (ctx as unknown as { message?: { locationMessage?: { degreesLatitude?: number; degreesLongitude?: number } } })
    .message?.locationMessage;
  const lat = loc?.degreesLatitude;
  const lng = loc?.degreesLongitude;

  if (typeof lat !== "number" || typeof lng !== "number") {
    await flowDynamic("No pude leer esa ubicación, intentá compartirla de nuevo (📎 → Ubicación).");
    return;
  }

  await state.update({ sharedLocation: { lat, lng } satisfies StoredLocation });
  await flowDynamic("📍 Ubicación recibida. Contame qué necesitás o qué punto de acopio querés registrar.");
});

export const welcomeFlow = addKeyword(EVENTS.WELCOME).addAction(async (ctx, { state, flowDynamic }) => {
  const history = (state.get("history") as ConversationHistory | undefined) ?? [];
  const sharedLocation = (state.get("sharedLocation") as StoredLocation | undefined) ?? null;

  const { reply, history: newHistory } = await handleMessage(history, ctx.body, {
    senderPhone: digitsOnly(ctx.from),
    sharedLocation,
  });

  // La ubicación compartida se usa como mucho en el turno siguiente a que
  // llegó: si no hizo falta, no queremos que quede "pegada" a un pedido
  // distinto más adelante en la misma conversación.
  await state.update({ history: newHistory, sharedLocation: null });
  await flowDynamic(reply);
});
