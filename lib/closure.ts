/**
 * Cierre conmemorativo de Pereira Unida.
 *
 * La emergencia terminó y la app queda en modo "solo lectura": se puede
 * mirar (como recuerdo de lo que hicimos juntos) pero ya no recibe
 * solicitudes, ofertas, comentarios ni suscripciones, y no envía más
 * notificaciones — salvo UNA de agradecimiento (ver
 * app/api/cron/farewell/route.ts), después de la cual se borran todas las
 * suscripciones push.
 *
 * Para reabrir la app en una emergencia futura: APP_CLOSED = false.
 */
export const APP_CLOSED = true;

export const CLOSED_MESSAGE =
  "Pereira Unida cerró operaciones. Gracias por todo lo que hicimos juntos.";

/**
 * Cifras del mensaje de despedida. Redondeadas hacia arriba a propósito:
 * la base de datos solo registra una parte de la ayuda real (familias
 * enteras detrás de cada solicitud, voluntarios que nunca se registraron,
 * donaciones de boca en boca).
 */
export const FAREWELL_STATS = {
  helpers: 2000,
  helped: 5000,
  requests: 500,
  collectionPoints: 250,
} as const;

export function formatStat(n: number): string {
  return `+${new Intl.NumberFormat("es-CO").format(n)}`;
}

export const FAREWELL_PUSH = {
  /** 15 de diciembre de 2026, 9:00 a. m. hora de Colombia (UTC-5). */
  sendAtIso: "2026-12-15T09:00:00-05:00",
  /** Ventana de seguridad: si el disparo llega fuera de esto, no se envía. */
  notBeforeIso: "2026-12-15T08:30:00-05:00",
  notAfterIso: "2026-12-16T00:00:00-05:00",
  tag: "pereiraunida-despedida",
  title: "Gracias, Pereira 💛",
  body: `Pereira Unida cierra sus puertas. ${formatStat(FAREWELL_STATS.helpers)} personas ayudaron a ${formatStat(FAREWELL_STATS.helped)} vecinos. Gracias por estar cuando más se necesitaba. Esta es la última notificación.`,
} as const;

export const DEVELOPER_NAME = "Julián Molina";
