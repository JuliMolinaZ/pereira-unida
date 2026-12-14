import { FAREWELL_PUSH } from "@/lib/closure";
import { sendFarewellAndUnsubscribeAll } from "@/lib/push";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Notificación de despedida, una sola vez: 14 dic 2026, 9:00 a. m. Colombia
 * (schedule "farewell" en vercel.json). Protegida con CRON_SECRET y con una
 * ventana de fecha: fuera de ese día no hace nada, aunque alguien la dispare.
 * Es idempotente porque borra las suscripciones antes de enviar.
 */
async function handle(request: Request) {
  const expected = process.env.CRON_SECRET;
  if (!expected || request.headers.get("authorization") !== `Bearer ${expected}`) {
    return Response.json({ error: "No autorizado." }, { status: 401 });
  }

  const now = Date.now();
  if (
    now < new Date(FAREWELL_PUSH.notBeforeIso).getTime() ||
    now >= new Date(FAREWELL_PUSH.notAfterIso).getTime()
  ) {
    return Response.json({ skipped: "fuera de la ventana de envío", ran_at: new Date().toISOString() });
  }

  const result = await sendFarewellAndUnsubscribeAll({
    title: FAREWELL_PUSH.title,
    body: FAREWELL_PUSH.body,
    url: "/",
    tag: FAREWELL_PUSH.tag,
  });
  return Response.json({ ...result, ran_at: new Date().toISOString() });
}

export const GET = handle;
export const POST = handle;
