"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Heart, HeartHandshake, MapPinned, Package, Phone, Users } from "lucide-react";
import { PereiraFlag } from "./BrandMark";
import { CLOSED_MESSAGE, DEVELOPER_NAME, FAREWELL_STATS, formatStat } from "@/lib/closure";

/**
 * Mensaje conmemorativo de cierre. La app sigue pintándose detrás (mapa,
 * reportes, ofertas) como recuerdo, pero ya no recibe nada: el servidor
 * rechaza toda escritura (lib/closure.ts) y acá además se interceptan los
 * envíos de formularios para responder con un aviso amable en vez de un
 * error.
 */

function useCountUp(target: number, run: boolean, durationMs = 1600): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!run) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const duration = reduce ? 1 : durationMs;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(target * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, run, durationMs]);
  return value;
}

function BigStat({
  value,
  label,
  icon,
  run,
  delay,
}: {
  value: number;
  label: string;
  icon: React.ReactNode;
  run: boolean;
  delay: number;
}) {
  const shown = useCountUp(value, run);
  return (
    <div
      className="farewell-rise rounded-[20px] bg-white/70 px-4 py-4 ring-1 ring-[#1c1410]/8"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-[#a61b1b]/10 text-[#a61b1b]">
        {icon}
      </div>
      <p className="font-[family-name:var(--font-fraunces)] text-[2.1rem] leading-none font-semibold tracking-tight text-[#1c1410] tabular-nums">
        {formatStat(shown)}
      </p>
      <p className="mt-1.5 text-[0.82rem] leading-snug text-[#4a3b32]">{label}</p>
    </div>
  );
}

function SmallStat({ value, label, icon }: { value: number; label: string; icon: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 rounded-2xl bg-[#ebe2d4]/70 px-3 py-2.5">
      <span className="text-[#3c2415]">{icon}</span>
      <p className="text-[0.8rem] leading-tight text-[#4a3b32]">
        <span className="font-semibold text-[#1c1410] tabular-nums">{formatStat(value)}</span> {label}
      </p>
    </div>
  );
}

export default function FarewellOverlay() {
  const [open, setOpen] = useState(true);
  const [toast, setToast] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const showToast = useCallback(() => {
    setToast(true);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(false), 4200);
  }, []);

  // Cualquier formulario de la app (pedir ayuda, ofrecer, comentar…) se
  // corta antes de llegar a React: la app es solo para mirar.
  useEffect(() => {
    const onSubmit = (event: Event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      showToast();
    };
    window.addEventListener("submit", onSubmit, true);
    return () => {
      window.removeEventListener("submit", onSubmit, true);
      window.clearTimeout(toastTimer.current);
    };
  }, [showToast]);

  useEffect(() => {
    if (!open) return;
    buttonRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <style>{`
        @keyframes farewell-fade { from { opacity: 0 } to { opacity: 1 } }
        @keyframes farewell-rise { from { opacity: 0; transform: translateY(14px) } to { opacity: 1; transform: none } }
        @keyframes farewell-beat { 0%,100% { transform: scale(1) } 12% { transform: scale(1.18) } 24% { transform: scale(1) } 36% { transform: scale(1.1) } }
        .farewell-fade { animation: farewell-fade .6s ease-out both }
        .farewell-rise { animation: farewell-rise .7s cubic-bezier(.2,.7,.2,1) both }
        .farewell-beat { animation: farewell-beat 2.4s ease-in-out infinite }
        @media (prefers-reduced-motion: reduce) {
          .farewell-fade, .farewell-rise, .farewell-beat { animation: none }
        }
      `}</style>

      {open ? (
        <div
          className="farewell-fade fixed inset-0 z-[2147483000] flex items-end justify-center bg-[rgba(20,14,11,0.55)] [color-scheme:light] backdrop-blur-[6px] sm:items-center sm:p-6"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="farewell-title"
            className="farewell-rise relative max-h-[94dvh] w-full max-w-[460px] overflow-y-auto overscroll-contain rounded-t-[30px] bg-[#f3ede4] shadow-[0_30px_80px_rgba(10,6,4,0.45)] sm:rounded-[30px]"
          >
            {/* Franja de la bandera de Pereira */}
            <div className="flex h-2 w-full overflow-hidden sm:rounded-t-[30px]" aria-hidden="true">
              <div className="flex-1 bg-[#f0c94c]" />
              <div className="flex-1 bg-[#c41a1a]" />
            </div>

            <div className="px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-8 sm:pt-8">
              <div className="flex items-center gap-2 text-[0.72rem] font-semibold tracking-[0.14em] text-[#4a3b32] uppercase">
                <PereiraFlag className="h-4 w-6" />
                Pereira Unida · 2026
              </div>

              <h1
                id="farewell-title"
                className="mt-4 font-[family-name:var(--font-fraunces)] text-[2.35rem] leading-[1.02] font-semibold tracking-tight text-[#1c1410]"
              >
                Gracias, Pereira.
                <Heart
                  className="farewell-beat ml-2 inline-block h-7 w-7 -translate-y-1 fill-[#c41a1a] text-[#c41a1a]"
                  aria-hidden="true"
                />
              </h1>

              <p className="mt-4 text-[0.98rem] leading-relaxed text-[#4a3b32]">
                Cuando la tierra tembló, Pereira y Dosquebradas no se quedaron quietas. Vecinos que no se
                conocían cargaron mercados, prestaron herramientas, abrieron sus casas y manejaron de
                madrugada para llevar agua, medicinas y compañía a quien lo necesitaba.
              </p>
              <p className="mt-3 text-[0.98rem] leading-relaxed text-[#4a3b32]">
                Esta app fue solo el punto de encuentro. <strong className="text-[#1c1410]">Ustedes fueron la ayuda.</strong>
              </p>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <BigStat
                  value={FAREWELL_STATS.helpers}
                  label="personas pusieron sus manos para ayudar"
                  icon={<HeartHandshake className="h-4 w-4" />}
                  run={open}
                  delay={150}
                />
                <BigStat
                  value={FAREWELL_STATS.helped}
                  label="personas y familias recibieron ayuda"
                  icon={<Users className="h-4 w-4" />}
                  run={open}
                  delay={300}
                />
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <SmallStat
                  value={FAREWELL_STATS.requests}
                  label="solicitudes atendidas"
                  icon={<MapPinned className="h-4 w-4" />}
                />
                <SmallStat
                  value={FAREWELL_STATS.collectionPoints}
                  label="puntos de acopio conectados"
                  icon={<Package className="h-4 w-4" />}
                />
              </div>

              <div className="mt-6 rounded-[18px] border border-[#1c1410]/10 bg-white/55 px-4 py-3.5 text-[0.86rem] leading-relaxed text-[#4a3b32]">
                La emergencia terminó y Pereira Unida cerró operaciones. La dejamos abierta como un
                recuerdo de lo que hicimos juntos: puedes recorrer el mapa, pero ya no recibe
                solicitudes ni envía notificaciones.
              </div>

              <a
                href="tel:123"
                className="mt-3 flex items-center gap-2 rounded-[18px] px-1 py-1 text-[0.82rem] text-[#4a3b32] hover:text-[#1c1410]"
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                ¿Una emergencia? Llama a la Línea 123.
              </a>

              <button
                ref={buttonRef}
                type="button"
                onClick={() => setOpen(false)}
                className="mt-5 w-full rounded-full bg-[#1c1410] px-5 py-3.5 text-[0.95rem] font-semibold text-[#f3ede4] shadow-[0_10px_24px_rgba(28,20,16,0.28)] transition hover:bg-[#3c2415] focus-visible:ring-4 focus-visible:ring-[#f0c94c]/60 focus-visible:outline-none"
              >
                Recorrer el recuerdo
              </button>

              <p className="mt-6 text-center text-[0.75rem] leading-relaxed text-[#4a3b32]/80">
                Agosto – diciembre de 2026 · Hecho en el Eje Cafetero
                <br />
                Desarrollada con <Heart className="inline h-3 w-3 -translate-y-px fill-[#c41a1a] text-[#c41a1a]" aria-label="amor" /> por{" "}
                <span className="font-semibold text-[#1c1410]">{DEVELOPER_NAME}</span>
              </p>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="farewell-fade fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 z-[2147483000] flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#1c1410]/92 py-2 pr-4 pl-2.5 text-[0.78rem] font-medium whitespace-nowrap text-[#f3ede4] shadow-[0_8px_24px_rgba(10,6,4,0.35)] backdrop-blur"
        >
          <PereiraFlag className="h-3.5 w-5" />
          En memoria · Ver mensaje
          <Heart className="h-3 w-3 fill-[#c41a1a] text-[#c41a1a]" aria-hidden="true" />
        </button>
      )}

      {toast ? (
        <div
          role="status"
          className="farewell-rise fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 z-[2147483001] w-[min(92vw,380px)] -translate-x-1/2 rounded-2xl bg-[#1c1410] px-4 py-3 text-center text-[0.85rem] leading-snug text-[#f3ede4] shadow-[0_12px_32px_rgba(10,6,4,0.4)]"
        >
          {CLOSED_MESSAGE}
        </div>
      ) : null}
    </>
  );
}
