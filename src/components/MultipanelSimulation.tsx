/**
 * =============================================================================
 * RECORRIDO AUTOMÁTICO POR VENTANAS + MODAL SECUENCIAL DE AGENTES — PARKIN
 * =============================================================================
 * QUÉ HACE:
 *   Ejecuta el flujo real de negocio contra `/api/rooms/*` simulando cambios
 *   de ventana reales del navegador sin romper la secuencia:
 *     1. Ventana 1 (Juan — Host): crea la sala, genera `https://parkin.pa/sala/<id>`
 *        + QR y envía sus preferencias en el chat.
 *     2. ¡Poom! Se abre Ventana 2 (Ana): entra por el link sin login y escribe
 *        sus preferencias + veto duro ("cero mariscos").
 *     3. ¡Poom! Se abre Ventana 3 (Luis): entra por el link (junto con Sofía),
 *        recibe nudge del Encuestador y dispara quórum 75% → Planificador.
 *     4. Regresa a Ventana 1 (Juan — Host): aprueba el lugar #1 → Reservador
 *        (código PK + mini mapa + .ics) → Cobrador (split + QR + 100%).
 *     5. Se abre una **ventana modal emergente** sobre el panel de Juan que
 *        recorre uno a uno el trabajo de cada agente con **auto-scroll natural
 *        (`requestAnimationFrame` ease-in-out)** y el botón `Siguiente →` en
 *        el lateral inferior derecho.
 * =============================================================================
 */

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  User,
  X,
} from "lucide-react";
import type { AgentRole, RoomState } from "@/lib/types";
import {
  type BackendMode,
  createRoom,
  dispatchRoomAction,
  sendRoomMessage,
} from "@/lib/api-client";
import { AGENT_META, formatShortTime } from "./agent-meta";
import { AgentDotSprite, OrganicScallopShape } from "./AgentDotSprite";
import { QrCodeSvg } from "./QrCodeSvg";
import { ScoreCard } from "./ScoreCard";
import { BookingCard } from "./BookingCard";
import { PaymentCard } from "./PaymentCard";

interface MultipanelSimulationProps {
  onBackToSplash: () => void;
}

type WindowOwner = "Juan" | "Ana" | "Luis";

const TOTAL_CHAT_STEPS = 12;
const SIMULATED_DOMAIN = "parkin.pa";

const WINDOW_THEMES: Record<
  WindowOwner,
  { roleLabel: string; accentBg: string; tabDot: string }
> = {
  Juan: { roleLabel: "Host", accentBg: "#FCE895", tabDot: "#D9A91C" },
  Ana: { roleLabel: "Entró por link", accentBg: "#D5E6FF", tabDot: "#3E9CE6" },
  Luis: { roleLabel: "Entró por link", accentBg: "#E7DCFF", tabDot: "#8F6BFF" },
};

const RECAP_SLIDES: Array<{
  role: AgentRole;
  title: string;
  subtitle: string;
}> = [
  {
    role: "ENCUESTADOR",
    title: "1. Encuestador — Preferencias y vetos capturados",
    subtitle:
      "Extrajo presupuesto, zonas, ambiente y vetos duros directamente de la conversación grupal.",
  },
  {
    role: "PLANIFICADOR",
    title: "2. Planificador — Algoritmo ponderado 35/30/20/15",
    subtitle:
      "Descartó automáticamente lugares con mariscos por el veto de Ana y calculó el Top 3 transparente.",
  },
  {
    role: "RESERVADOR",
    title: "3. Reservador — Mesa confirmada + Mini Mapa + .ics",
    subtitle:
      "Emitió el código PK, ubicó el lugar en el mapa y dejó lista la invitación de calendario.",
  },
  {
    role: "COBRADOR",
    title: "4. Cobrador — Cuenta dividida y 100% saldada",
    subtitle:
      "Generó QRs individuales, recordó solo a los pendientes y cerró el parkin al 100%.",
  },
];

function cleanNatural(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/(?:^|\s)#(\d+)\b[:.)-]?\s*/g, "\n$1. ")
    .trim();
}

/** Curva cúbica suave para un auto-scroll humano y fluido. */
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function MultipanelSimulation({
  onBackToSplash,
}: MultipanelSimulationProps) {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [backendMode, setBackendMode] = useState<BackendMode>("live");

  // Ventana actualmente en primer plano (simulando apertura de ventanas de navegador)
  const [activeWindow, setActiveWindow] = useState<WindowOwner>("Juan");
  const [openedWindows, setOpenedWindows] = useState<WindowOwner[]>(["Juan"]);
  const [windowBanner, setWindowBanner] = useState<string | null>(null);

  // Modal emergente post-chat mostrando cada agente secuencialmente + ventana final de factura/detalles
  const [showAgentModal, setShowAgentModal] = useState(false);
  const [showParkinDetails, setShowParkinDetails] = useState(false);
  const [recapIndex, setRecapIndex] = useState(0);
  const [pressingNext, setPressingNext] = useState(false);

  const [step, setStep] = useState(0);
  const [caption, setCaption] = useState(
    "Iniciando simulación completa del flujo de negocio..."
  );
  const [typingDraft, setTypingDraft] = useState("");
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [runId, setRunId] = useState(1);
  const [busy, setBusy] = useState(false);
  const [flowError, setFlowError] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const recapScrollRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const speedRef = useRef(speed);
  speedRef.current = speed;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [room?.messages.length, activeWindow, typingDraft]);

  const smartWait = useCallback(
    async (ms: number, isCancelled: () => boolean) => {
      let elapsed = 0;
      const slice = 80;
      while (elapsed < ms) {
        if (isCancelled()) return;
        await new Promise((r) => setTimeout(r, slice));
        if (!pausedRef.current) {
          elapsed += slice * speedRef.current;
        }
      }
    },
    []
  );

  /** Auto-scroll natural a 60fps usando requestAnimationFrame + easeInOutCubic. */
  const smoothAutoScroll = useCallback(
    (el: HTMLElement, durationMs: number, isCancelled: () => boolean) =>
      new Promise<void>((resolve) => {
        const startTop = el.scrollTop;
        const maxTop = el.scrollHeight - el.clientHeight;
        if (maxTop <= 8) {
          resolve();
          return;
        }

        let elapsed = 0;
        let lastTs = performance.now();

        function frame(now: number) {
          if (isCancelled()) {
            resolve();
            return;
          }
          const dt = now - lastTs;
          lastTs = now;

          if (!pausedRef.current) {
            elapsed += dt * speedRef.current;
            const progress = Math.min(1, elapsed / durationMs);
            el.scrollTop = startTop + (maxTop - startTop) * easeInOutCubic(progress);
            if (progress >= 1) {
              resolve();
              return;
            }
          }
          requestAnimationFrame(frame);
        }

        requestAnimationFrame(frame);
      }),
    []
  );

  // ===========================================================================
  // FASE A: SECUENCIA POR VENTANAS (JUAN -> ANA -> LUIS -> JUAN)
  // ===========================================================================
  useEffect(() => {
    let cancelled = false;
    const isCancelled = () => cancelled;

    async function switchToWindow(owner: WindowOwner, bannerText: string) {
      setOpenedWindows((prev) => (prev.includes(owner) ? prev : [...prev, owner]));
      setActiveWindow(owner);
      setWindowBanner(bannerText);
      await smartWait(1100, isCancelled);
      if (!cancelled) setWindowBanner(null);
    }

    async function simulateTyping(fullText: string) {
      const chunkSize = 3;
      for (let i = chunkSize; i <= fullText.length; i += chunkSize) {
        if (isCancelled()) return;
        setTypingDraft(fullText.slice(0, i));
        await smartWait(45, isCancelled);
      }
      setTypingDraft(fullText);
      await smartWait(300, isCancelled);
      setTypingDraft("");
    }

    async function runFullFlow() {
      setShowAgentModal(false);
      setShowParkinDetails(false);
      setRecapIndex(0);
      setOpenedWindows(["Juan"]);
      setActiveWindow("Juan");
      setWindowBanner(null);
      setTypingDraft("");
      setFlowError(null);
      setRoom(null);

      // PASO 1: Juan (Host) crea la sala (con Sofía invitada para no disparar quórum 1/1 al primer mensaje)
      setStep(1);
      setCaption(
        "Paso 1/12 — Juan (Host) crea «Parkin del Sábado» y genera el link compartible + QR."
      );
      setBusy(true);
      const createdRes = await createRoom({
        title: "Parkin del Sábado",
        city: "Ciudad de Panamá",
        currency: "USD",
        targetDate: "Hoy sábado",
        organizerName: "Juan",
        guestNames: ["Sofía"],
        useDemoPreset: false,
      });
      if (cancelled) return;
      let current = createdRes.data;
      setBackendMode(createdRes.mode);
      setRoom(current);
      setBusy(false);
      await smartWait(1200, isCancelled);

      const juan = current.participants.find((p) => p.name === "Juan")!;
      const sofia = current.participants.find((p) => p.name === "Sofía")!;

      // PASO 2: Juan escribe primero (1/2 = 50% < 70% -> permanece en POLLING)
      setStep(2);
      setCaption(
        "Paso 2/12 — Juan escribe sus preferencias en lenguaje natural desde la ventana de Host."
      );
      const juanMsg =
        "Por mí hasta $28 en Casco Viejo, algo rooftop o chill a las 8pm.";
      await simulateTyping(juanMsg);
      if (cancelled) return;
      setBusy(true);
      current = (
        await sendRoomMessage(current.id, {
          senderId: juan.id,
          senderName: juan.name,
          content: juanMsg,
        })
      ).data;
      if (cancelled) return;
      setRoom(current);
      setBusy(false);
      await smartWait(1100, isCancelled);

      // PASO 3: ¡Poom! Se abre una nueva ventana para Ana desde el link (3 personas)
      setStep(3);
      setCaption(
        `Paso 3/12 — ¡Se abre nueva ventana! Ana entra por https://${SIMULATED_DOMAIN}/sala/${current.id} sin login.`
      );
      setBusy(true);
      current = (
        await dispatchRoomAction(current.id, { type: "JOIN_GUEST", name: "Ana" })
      ).data;
      if (cancelled) return;
      setRoom(current);
      setBusy(false);
      await switchToWindow(
        "Ana",
        `Nueva ventana abierta · Ana entró por https://${SIMULATED_DOMAIN}/sala/${current.id}`
      );
      if (cancelled) return;

      const ana = current.participants.find((p) => p.name === "Ana");
      if (!ana) throw new Error("No se pudo registrar a Ana en la sala.");

      // PASO 4: Ana responde en su ventana con veto duro (2/3 = 66.7% < 70% -> sigue en POLLING)
      setStep(4);
      setCaption(
        "Paso 4/12 — Ana responde en su ventana incluyendo un veto duro («cero mariscos»)."
      );
      const anaMsg =
        "Máximo $25 por Casco Viejo, tapas o rooftop a las 8pm. Cero mariscos porfa!";
      await simulateTyping(anaMsg);
      if (cancelled) return;
      setBusy(true);
      current = (
        await sendRoomMessage(current.id, {
          senderId: ana.id,
          senderName: ana.name,
          content: anaMsg,
        })
      ).data;
      if (cancelled) return;
      setRoom(current);
      setBusy(false);
      await smartWait(1100, isCancelled);

      // PASO 5: ¡Poom! Se abre otra ventana para Luis desde el link (4 personas)
      setStep(5);
      setCaption(
        `Paso 5/12 — ¡Se abre nueva ventana! Luis entra por https://${SIMULATED_DOMAIN}/sala/${current.id}.`
      );
      setBusy(true);
      current = (
        await dispatchRoomAction(current.id, { type: "JOIN_GUEST", name: "Luis" })
      ).data;
      if (cancelled) return;
      setRoom(current);
      setBusy(false);
      await switchToWindow(
        "Luis",
        `Nueva ventana abierta · Luis entró por https://${SIMULATED_DOMAIN}/sala/${current.id}`
      );
      if (cancelled) return;

      const luis = current.participants.find((p) => p.name === "Luis");
      if (!luis) throw new Error("No se pudo registrar a Luis en la sala.");

      // PASO 6: Encuestador manda nudge automático a los rezagados
      setStep(6);
      setCaption(
        "Paso 6/12 — El Encuestador detecta que Luis y Sofía faltan y manda un nudge automático."
      );
      setBusy(true);
      current = (
        await dispatchRoomAction(current.id, { type: "NUDGE_PENDING" })
      ).data;
      if (cancelled) return;
      setRoom(current);
      setBusy(false);
      await smartWait(1200, isCancelled);

      // PASO 7: Luis responde -> Quórum 75% -> Planificador ponderado!
      setStep(7);
      setCaption(
        "Paso 7/12 — Luis responde en su ventana → Quórum 75% → El Planificador pondera 35/30/20/15."
      );
      const luisMsg =
        "Me sirve hasta $25 en Casco Viejo o San Francisco, ambiente chill a las 8pm.";
      await simulateTyping(luisMsg);
      if (cancelled) return;
      setBusy(true);
      current = (
        await sendRoomMessage(current.id, {
          senderId: luis.id,
          senderName: luis.name,
          content: luisMsg,
        })
      ).data;
      if (cancelled) return;
      if (current.phase === "POLLING") {
        current = (await dispatchRoomAction(current.id, { type: "CLOSE_POLL" }))
          .data;
        if (cancelled) return;
      }
      setRoom(current);
      setBusy(false);
      await smartWait(1500, isCancelled);

      // PASO 8: Regresamos a la ventana de Juan (Host) para aprobar y cerrar todo
      setStep(8);
      setCaption(
        "Paso 8/12 — Regresamos al panel de Juan (Host) para aprobar el ganador y lanzar al Reservador."
      );
      await switchToWindow(
        "Juan",
        "Regresando a la ventana principal de Juan (Host)"
      );
      if (cancelled) return;

      const winner = current.rankedVenues.find(
        (v) => v.disqualifiedBy.length === 0
      )?.venue;
      if (winner) {
        setBusy(true);
        current = (
          await dispatchRoomAction(current.id, {
            type: "CONFIRM_VENUE",
            venueId: winner.id,
          })
        ).data;
        if (cancelled) return;
        setRoom(current);
        setBusy(false);
      }
      await smartWait(1400, isCancelled);

      // PASO 9: Juan y Ana pagan
      setStep(9);
      setCaption("Paso 9/12 — Juan y Ana confirman sus pagos (50%).");
      setBusy(true);
      current = (
        await dispatchRoomAction(current.id, {
          type: "MARK_PAID",
          participantId: juan.id,
        })
      ).data;
      if (cancelled) return;
      current = (
        await dispatchRoomAction(current.id, {
          type: "MARK_PAID",
          participantId: ana.id,
        })
      ).data;
      if (cancelled) return;
      setRoom(current);
      setBusy(false);
      await smartWait(1100, isCancelled);

      // PASO 10: Cobrador recuerda solo a los morosos (Luis y Sofía)
      setStep(10);
      setCaption(
        "Paso 10/12 — El Cobrador envía recordatorio selectivo únicamente a Luis y Sofía."
      );
      setBusy(true);
      current = (await dispatchRoomAction(current.id, { type: "NUDGE_UNPAID" }))
        .data;
      if (cancelled) return;
      setRoom(current);
      setBusy(false);
      await smartWait(1100, isCancelled);

      // PASO 11: Luis paga
      setStep(11);
      setCaption("Paso 11/12 — Luis confirma su pago con QR (75%).");
      setBusy(true);
      current = (
        await dispatchRoomAction(current.id, {
          type: "MARK_PAID",
          participantId: luis.id,
        })
      ).data;
      if (cancelled) return;
      setRoom(current);
      setBusy(false);
      await smartWait(900, isCancelled);

      // PASO 12: Sofía paga -> 100% -> Se abre el modal emergente de los 4 agentes sobre Juan
      setStep(12);
      setCaption(
        "Paso 12/12 — ¡100% saldado! Abriendo el resumen modal de todo lo que hizo cada agente..."
      );
      setBusy(true);
      current = (
        await dispatchRoomAction(current.id, {
          type: "MARK_PAID",
          participantId: sofia.id,
        })
      ).data;
      if (cancelled) return;
      setRoom(current);
      setBusy(false);
      await smartWait(1200, isCancelled);
      if (cancelled) return;

      setRecapIndex(0);
      setShowAgentModal(true);
    }

    runFullFlow().catch((err) => {
      if (!cancelled) {
        setBusy(false);
        setFlowError(
          err instanceof Error
            ? err.message
            : "Ocurrió un error ejecutando la simulación."
        );
      }
    });

    return () => {
      cancelled = true;
    };
  }, [runId, smartWait]);

  // ===========================================================================
  // FASE B: MODAL EMERGENTE CON AUTO-SCROLL NATURAL + CLIC EN "SIGUIENTE →"
  // ===========================================================================
  useEffect(() => {
    if (!showAgentModal) return;
    let cancelled = false;
    const isCancelled = () => cancelled;

    async function runModalSlide() {
      const el = recapScrollRef.current;
      if (el) el.scrollTop = 0;
      setPressingNext(false);
      setCaption(
        `Resumen por agente (${recapIndex + 1}/${RECAP_SLIDES.length}) — ${
          RECAP_SLIDES[recapIndex].title
        }`
      );

      // Pausa natural arriba para leer el encabezado
      await smartWait(1100, isCancelled);
      if (cancelled) return;

      // Auto-scroll fluido a 60fps con curva ease-in-out
      if (el) {
        const overflow = el.scrollHeight - el.clientHeight;
        if (overflow > 12) {
          const duration = Math.min(4200, Math.max(2000, overflow * 8));
          await smoothAutoScroll(el, duration, isCancelled);
        }
      }
      if (cancelled) return;

      // Pausa natural al llegar al fondo
      await smartWait(1300, isCancelled);
      if (cancelled) return;

      if (recapIndex < RECAP_SLIDES.length - 1) {
        setPressingNext(true);
        await smartWait(360, isCancelled);
        if (cancelled) return;
        setPressingNext(false);
        setRecapIndex((prev) => Math.min(RECAP_SLIDES.length - 1, prev + 1));
      } else {
        setCaption(
          "¡Recorrido completo al 100%! ¿Se arma el parkin? ¡Ya quedó!"
        );
      }
    }

    runModalSlide();
    return () => {
      cancelled = true;
    };
  }, [showAgentModal, recapIndex, smartWait, smoothAutoScroll]);

  const progressPct = !showAgentModal
    ? Math.round((step / (TOTAL_CHAT_STEPS + RECAP_SLIDES.length)) * 100)
    : Math.round(
        ((TOTAL_CHAT_STEPS + recapIndex + 1) /
          (TOTAL_CHAT_STEPS + RECAP_SLIDES.length)) *
          100
      );

  const simulatedUrl = room
    ? `https://${SIMULATED_DOMAIN}/sala/${room.id}`
    : `https://${SIMULATED_DOMAIN}/sala/...`;

  const theme = WINDOW_THEMES[activeWindow];
  const activeParticipant = room?.participants.find(
    (p) => p.name.toLowerCase() === activeWindow.toLowerCase()
  );
  const activePayment = room?.paymentPlan?.items.find(
    (i) => i.participantId === activeParticipant?.id
  );
  const currentSlide = RECAP_SLIDES[recapIndex];
  const slideMeta = AGENT_META[currentSlide.role];
  const respondedCount =
    room?.participants.filter((p) => p.preferences.responded).length ?? 0;

  return (
    <div className="min-h-screen bg-[#F8F6F0] text-[#111318]">
      {/* Barra superior de control del recorrido */}
      <header className="sticky top-0 z-30 border-b border-[#111318]/10 bg-[#F8F6F0]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToSplash}
              className="font-[family-name:var(--font-brand)] text-2xl leading-none tracking-[-0.04em] text-[#111318] uppercase transition-opacity hover:opacity-75"
              title="Volver al Splash"
            >
              PARKIN
            </button>
            <span className="rounded-full bg-[#E7DCFF] px-3 py-1 text-xs font-bold text-[#111318]">
              Recorrido en Vivo · {backendMode === "live" ? "API Real" : "Demo"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#111318]/15 bg-white px-3.5 py-1.5 text-xs font-bold text-[#111318] hover:bg-[#EFECE4]"
            >
              {paused ? (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Reanudar
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  Pausar
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
              className="rounded-full border border-[#111318]/15 bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#111318] hover:bg-[#EFECE4]"
            >
              {speed}x
            </button>

            {room && room.phase === "DONE" && !showAgentModal && (
              <button
                type="button"
                onClick={() => {
                  setRecapIndex(0);
                  setShowAgentModal(true);
                }}
                className="rounded-full bg-[#D5E6FF] px-3.5 py-1.5 text-xs font-bold text-[#111318] hover:bg-[#BFD8FF]"
              >
                Ver resumen de agentes
              </button>
            )}

            <button
              type="button"
              onClick={() => setRunId((n) => n + 1)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FCE895] px-3.5 py-1.5 text-xs font-bold text-[#111318] hover:bg-[#F5D75E]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reiniciar
            </button>

            {room && (
              <Link
                href={`/r/${room.id}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#111318] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#262B36]"
              >
                Abrir sala real
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>

        {/* Barra de narrador + progreso */}
        <div className="border-t border-[#111318]/10 bg-white px-4 py-2.5">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 font-bold text-[#111318]">
                <Sparkles className="h-3.5 w-3.5 text-[#8F6BFF]" />
                {caption}
              </span>
              <span className="font-mono text-[11px] font-bold text-[#111318]/60">
                {progressPct}%
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[#F8F6F0]">
              <div
                className="h-full rounded-full bg-[#111318] transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>
      </header>

      {flowError && (
        <div className="mx-auto max-w-[1440px] px-4 pt-3">
          <div className="rounded-2xl border border-[#111318]/15 bg-[#FFD6DC] px-4 py-2 text-xs font-bold text-[#111318]">
            Error en simulación: {flowError}
          </div>
        </div>
      )}

      {/* =====================================================================
          ESCRITORIO PRINCIPAL: VENTANA ACTIVA DEL NAVEGADOR + ACTIVIDAD EN VIVO
         ===================================================================== */}
      {room && (
        <main className="mx-auto grid max-w-[1440px] gap-4 p-4 lg:grid-cols-12">
          {/* Izquierda (8 cols): Ventana de navegador que se "abre" por cada usuario */}
          <div className="space-y-3 lg:col-span-8">
            {/* Pestañas de ventanas abiertas en el navegador */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {openedWindows.map((owner) => {
                  const t = WINDOW_THEMES[owner];
                  const isCurrent = owner === activeWindow;
                  return (
                    <button
                      key={owner}
                      type="button"
                      onClick={() => setActiveWindow(owner)}
                      style={
                        isCurrent ? { backgroundColor: t.accentBg } : undefined
                      }
                      className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                        isCurrent
                          ? "border-[#111318] text-[#111318]"
                          : "border-[#111318]/10 bg-white text-[#111318]/55 hover:text-[#111318]"
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: t.tabDot }}
                      />
                      Ventana: {owner} ({t.roleLabel})
                    </button>
                  );
                })}
              </div>

              <div className="hidden items-center gap-2 rounded-full border border-[#111318]/10 bg-[#CBEFD8] px-3 py-1 text-[11px] font-bold text-[#111318] sm:inline-flex">
                <span>{room.participants.length} conectados sin login</span>
              </div>
            </div>

            {/* Banner animado cuando "poom" se abre otra ventana */}
            {windowBanner && (
              <div className="animate-window-pop flex items-center justify-center gap-2 rounded-full bg-[#111318] px-4 py-2 text-xs font-bold text-[#FCE895]">
                <Globe className="h-3.5 w-3.5" />
                {windowBanner}
              </div>
            )}

            {/* Ventana de navegador en primer plano (key={activeWindow} dispara el efecto "poom" al cambiar) */}
            <section
              key={activeWindow}
              className="animate-window-pop flex h-[560px] flex-col overflow-hidden rounded-[28px] border border-[#111318]/15 bg-white"
            >
              {/* Barra de título + URL realista parkin.pa */}
              <div
                className="flex flex-wrap items-center justify-between gap-2 border-b border-[#111318]/10 px-4 py-3"
                style={{ backgroundColor: theme.accentBg }}
              >
                <div className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-full bg-[#111318]/25" />
                  <span className="h-3 w-3 rounded-full bg-[#111318]/25" />
                  <span className="h-3 w-3 rounded-full bg-[#111318]/25" />
                </div>

                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-white/90 px-3.5 py-1 font-mono text-xs font-semibold text-[#111318]">
                  <Globe className="h-3.5 w-3.5 shrink-0 text-[#111318]/50" />
                  <span className="truncate">{simulatedUrl}</span>
                </div>

                <span className="shrink-0 rounded-full bg-[#111318] px-3 py-1 text-xs font-bold text-white">
                  {activeWindow} · {theme.roleLabel}
                </span>
              </div>

              {/* Cinta informativa del link/QR (solo visible para Juan Host en los primeros pasos) o estado de pago */}
              {activePayment ? (
                <div className="flex items-center justify-between border-b border-[#111318]/10 bg-[#FAF8F4] px-5 py-2 text-xs">
                  <span className="font-semibold text-[#111318]/75">
                    Tu parte en {room.title}:{" "}
                    <strong className="font-mono text-[#111318]">
                      ${activePayment.amount.toFixed(2)} {room.currency}
                    </strong>
                  </span>
                  {activePayment.status === "PAID" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#CBEFD8] px-2.5 py-0.5 text-[11px] font-bold text-[#111318]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Pagado
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#FCE895] px-2.5 py-0.5 text-[11px] font-bold text-[#111318]">
                      Pendiente
                    </span>
                  )}
                </div>
              ) : (
                activeWindow === "Juan" && (
                  <div className="flex items-center justify-between gap-3 border-b border-[#111318]/10 bg-[#FAF8F4] px-5 py-2 text-xs">
                    <span className="font-medium text-[#111318]/75">
                      Link compartido con el grupo:{" "}
                      <strong className="font-mono text-[#111318]">
                        {simulatedUrl}
                      </strong>
                    </span>
                    <QrCodeSvg payload={simulatedUrl} sizeClass="h-9 w-9" />
                  </div>
                )
              )}

              {/* Hilo del chat visto desde la ventana del usuario activo */}
              <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
                {room.messages.map((msg) => {
                  const isAgent = msg.senderType === "AGENT";
                  const isSelf =
                    !isAgent &&
                    msg.senderName.toLowerCase() === activeWindow.toLowerCase();
                  const role: AgentRole = msg.agentRole ?? "SISTEMA";
                  const meta = AGENT_META[role];

                  return (
                    <div
                      key={msg.id}
                      className={`flex items-end gap-2.5 ${
                        isSelf ? "justify-end" : "justify-start"
                      }`}
                    >
                      {!isSelf && (
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-[#111318]/10 ${
                            isAgent ? meta.bubbleClass : "bg-[#F8F6F0]"
                          }`}
                        >
                          {isAgent ? (
                            <AgentDotSprite role={role} size={24} />
                          ) : (
                            <User className="h-4 w-4 text-[#111318]/65" />
                          )}
                        </div>
                      )}

                      <div
                        className={`flex max-w-[80%] flex-col ${
                          isSelf ? "items-end" : "items-start"
                        }`}
                      >
                        <div className="mb-1 flex items-center gap-2 px-1 text-[11px]">
                          <span className="font-semibold text-[#111318]">
                            {isAgent ? meta.label : msg.senderName}
                          </span>
                          <span className="font-mono text-[10px] text-[#111318]/45">
                            {formatShortTime(msg.timestamp)}
                          </span>
                        </div>
                        <div
                          className={`whitespace-pre-line border px-4 py-3 text-[13.5px] leading-relaxed ${
                            isAgent
                              ? `${meta.bubbleClass} rounded-[22px] rounded-bl-[6px] text-[#111318]`
                              : isSelf
                              ? "rounded-[22px] rounded-br-[6px] border-[#111318] bg-[#111318] text-white"
                              : "rounded-[22px] rounded-bl-[6px] border-[#111318]/10 bg-[#F8F6F0] text-[#111318]"
                          }`}
                        >
                          {cleanNatural(msg.content)}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={chatEndRef} />
              </div>

              {/* Barra inferior de escritura */}
              <div className="border-t border-[#111318]/10 bg-[#FAF8F4] px-4 py-3">
                <div className="rounded-full border border-[#111318]/15 bg-white px-4 py-2.5 text-sm text-[#111318]">
                  {typingDraft ? (
                    <span className="font-medium text-[#111318]">
                      {typingDraft}
                      <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-[#111318] align-middle" />
                    </span>
                  ) : (
                    <span className="text-[#111318]/40">
                      Escribe como {activeWindow} en {SIMULATED_DOMAIN}...
                    </span>
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* Derecha (4 cols): Actividad en vivo parpadeando en el color de cada agente */}
          <aside className="lg:col-span-4">
            <div className="rounded-[28px] border border-[#111318]/10 bg-white p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[#111318]" />
                  <h2 className="font-[family-name:var(--font-display)] text-sm font-bold text-[#111318]">
                    Actividad en vivo
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#CBEFD8] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#111318]">
                  <span className="h-2 w-2 animate-ping rounded-full bg-[#279A5C]" />
                  {busy ? "Procesando" : "En vivo"}
                </span>
              </div>

              <div className="max-h-[550px] space-y-2 overflow-y-auto pr-1">
                {[...room.agentLogs]
                  .sort(
                    (a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)
                  )
                  .slice(0, 14)
                  .map((evt, idx) => {
                    const isLatest = idx === 0;
                    const meta = AGENT_META[evt.agent];
                    return (
                      <div
                        key={evt.id}
                        style={
                          isLatest
                            ? ({
                                "--live-pulse-bg": meta.pulseBgHex,
                                "--live-pulse-accent": meta.accentHex,
                              } as React.CSSProperties)
                            : undefined
                        }
                        className={`flex items-start gap-2.5 rounded-[18px] border p-2.5 text-xs ${
                          isLatest
                            ? "animate-live-event bg-white"
                            : "border-[#111318]/10 bg-[#F8F6F0]"
                        }`}
                      >
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-[#111318]/10 bg-white">
                          <AgentDotSprite
                            role={evt.agent}
                            size={18}
                            animate={isLatest}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#111318]">
                              {evt.title}
                            </span>
                            <span className="font-mono text-[10px] text-[#111318]/45">
                              {formatShortTime(evt.timestamp)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-[#111318]/70">
                            {evt.detail}
                          </p>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </aside>
        </main>
      )}

      {/* =====================================================================
          FASE B: VENTANA MODAL EMERGENTE SECUENCIAL POR AGENTE (AUTO-SCROLL)
         ===================================================================== */}
      {showAgentModal && room && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111318]/50 p-4 backdrop-blur-xs">
          <div className="animate-window-pop relative flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-[32px] border border-[#111318]/15 bg-[#F8F6F0]">
            {/* Barra superior del modal con pestañas de los 4 agentes + botón cerrar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#111318]/10 bg-white px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {RECAP_SLIDES.map((s, idx) => {
                  const m = AGENT_META[s.role];
                  const isActive = idx === recapIndex;
                  return (
                    <button
                      key={s.role}
                      type="button"
                      onClick={() => setRecapIndex(idx)}
                      style={
                        isActive
                          ? {
                              backgroundColor: m.pulseBgHex,
                              borderColor: m.accentHex,
                            }
                          : undefined
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition ${
                        isActive
                          ? "text-[#111318]"
                          : "border-[#111318]/10 bg-[#F8F6F0] text-[#111318]/55 hover:text-[#111318]"
                      }`}
                    >
                      <AgentDotSprite
                        role={s.role}
                        size={16}
                        animate={isActive}
                      />
                      {m.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowAgentModal(false)}
                className="rounded-full bg-[#F8F6F0] p-1.5 text-[#111318] transition hover:bg-[#EFECE4]"
                title="Cerrar modal y volver a la ventana de Juan"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Cabecera del agente actual dentro del modal */}
            <div
              className="flex items-center gap-3 border-b border-[#111318]/10 px-5 py-3.5"
              style={{ backgroundColor: slideMeta.pulseBgHex }}
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#111318]/10 bg-white">
                <AgentDotSprite role={currentSlide.role} size={34} animate />
              </div>
              <div>
                <h2 className="font-[family-name:var(--font-display)] text-base font-extrabold text-[#111318] sm:text-lg">
                  {currentSlide.title}
                </h2>
                <p className="text-xs font-medium text-[#111318]/75">
                  {currentSlide.subtitle}
                </p>
              </div>
            </div>

            {/* Contenido con auto-scroll suave a 60fps */}
            <div
              ref={recapScrollRef}
              className="flex-1 space-y-4 overflow-y-auto p-5"
            >
              {/* SLIDE 1: ENCUESTADOR */}
              {recapIndex === 0 && (
                <div className="rounded-[24px] border border-[#111318]/10 bg-[#D5E6FF] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-9 w-9 items-center justify-center rounded-2xl border border-[#111318]/10 bg-white">
                        <AgentDotSprite role="ENCUESTADOR" size={24} />
                      </div>
                      <h3 className="font-[family-name:var(--font-display)] text-sm font-bold text-[#111318]">
                        Preferencias capturadas
                      </h3>
                    </div>
                    <span className="rounded-full bg-white px-3 py-0.5 font-mono text-xs font-bold text-[#111318]">
                      {respondedCount}/{room.participants.length} listos
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {room.participants.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-[18px] border border-[#111318]/10 bg-white px-4 py-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#111318]">
                            {p.name}
                            {p.isOrganizer && (
                              <span className="ml-1.5 rounded-full bg-[#F8F6F0] px-2 py-0.5 text-[10px] font-semibold text-[#111318]/70">
                                Host
                              </span>
                            )}
                          </span>
                          {p.preferences.responded ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#CBEFD8] px-2.5 py-0.5 text-[10px] font-bold text-[#111318]">
                              <CheckCircle2 className="h-3 w-3" />
                              Capturado
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FCE895] px-2.5 py-0.5 text-[10px] font-bold text-[#111318]">
                              <Clock className="h-3 w-3" />
                              Pendiente ({p.nudgeCount})
                            </span>
                          )}
                        </div>
                        {p.preferences.responded && (
                          <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                            {p.preferences.budgetMax && (
                              <span className="rounded-full bg-[#CBEFD8] px-2.5 py-0.5 font-mono text-[#111318]">
                                ≤ ${p.preferences.budgetMax}
                              </span>
                            )}
                            {p.preferences.zones.map((z) => (
                              <span
                                key={z}
                                className="rounded-full bg-[#D5E6FF] px-2.5 py-0.5 text-[#111318]"
                              >
                                {z}
                              </span>
                            ))}
                            {p.preferences.vibes.map((v) => (
                              <span
                                key={v}
                                className="rounded-full bg-[#E7DCFF] px-2.5 py-0.5 text-[#111318]"
                              >
                                {v}
                              </span>
                            ))}
                            {p.preferences.vetoes.map((veto) => (
                              <span
                                key={veto}
                                className="inline-flex items-center gap-1 rounded-full bg-[#FFD6DC] px-2.5 py-0.5 text-[#111318]"
                              >
                                <ShieldAlert className="h-3 w-3" />
                                no {veto}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SLIDE 2: PLANIFICADOR */}
              {recapIndex === 1 && room.rankedVenues.length > 0 && (
                <ScoreCard
                  rankedVenues={room.rankedVenues}
                  selectedVenueId={room.selectedVenueId}
                  canApprove={false}
                  busy={false}
                  currency={room.currency}
                  onApproveVenue={async () => {}}
                />
              )}

              {/* SLIDE 3: RESERVADOR CON MINI MAPA */}
              {recapIndex === 2 && room.booking && (
                <BookingCard booking={room.booking} />
              )}

              {/* SLIDE 4: COBRADOR 100% */}
              {recapIndex === 3 && room.paymentPlan && (
                <div className="space-y-4">
                  <div className="relative flex items-center gap-3 overflow-hidden rounded-[26px] border border-[#111318]/10 bg-[#FAD8EA] p-4">
                    <OrganicScallopShape
                      fill="#F4B6D7"
                      className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 opacity-90"
                    />
                    <div className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#111318]/10 bg-white">
                      <AgentDotSprite role="SISTEMA" size={32} animate />
                    </div>
                    <div className="relative z-10">
                      <p className="font-[family-name:var(--font-display)] text-lg font-extrabold text-[#111318]">
                        ¿Se arma el parkin? ¡Ya quedó!
                      </p>
                      <p className="text-xs text-[#111318]/75">
                        Los 4 agentes completaron todo el flujo de punta a punta
                        al 100%.
                      </p>
                    </div>
                  </div>

                  <PaymentCard
                    paymentPlan={room.paymentPlan}
                    busy={false}
                    onAction={async () => {}}
                  />
                </div>
              )}
            </div>

            {/* Footer del modal con botones en el lateral inferior derecho */}
            <div className="flex items-center justify-between gap-2 border-t border-[#111318]/10 bg-white px-5 py-3">
              <span className="font-mono text-xs font-bold text-[#111318]/55">
                Agente {recapIndex + 1} de {RECAP_SLIDES.length}
              </span>

              <div className="flex items-center gap-2">
                {recapIndex > 0 && (
                  <button
                    type="button"
                    onClick={() => setRecapIndex((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#111318]/20 bg-[#F8F6F0] px-4 py-2 text-xs font-bold text-[#111318] transition hover:bg-[#EFECE4]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Anterior
                  </button>
                )}

                {recapIndex < RECAP_SLIDES.length - 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setRecapIndex((i) =>
                        Math.min(RECAP_SLIDES.length - 1, i + 1)
                      )
                    }
                    className={`inline-flex items-center gap-2 rounded-full bg-[#111318] px-5 py-2.5 font-[family-name:var(--font-display)] text-xs font-bold text-white transition-all ${
                      pressingNext
                        ? "scale-95 ring-4 ring-[#FCE895]"
                        : "hover:bg-[#262B36]"
                    }`}
                  >
                    Siguiente
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowAgentModal(false);
                      setShowParkinDetails(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-full bg-[#111318] px-5 py-2.5 font-[family-name:var(--font-display)] text-xs font-bold text-[#FCE895] transition hover:bg-[#262B36]"
                  >
                    Ver detalles del parkin
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          VENTANA FINAL: DETALLES COMPLETOS Y FACTURA TRANSPARENTE DEL PARKIN
          (Con los 4 agentes asomados desde arriba mirando hacia abajo su obra)
         ===================================================================== */}
      {showParkinDetails && room && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111318]/55 p-4 backdrop-blur-xs">
          <div className="animate-window-pop relative w-full max-w-2xl pt-11">
            {/* Los 4 agentes asomados arriba mirando hacia abajo el trabajo completado */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-end justify-center gap-5 sm:gap-8"
              aria-hidden="true"
            >
              {(
                [
                  { role: "ENCUESTADOR" as AgentRole, bg: "#D5E6FF", rot: "-rotate-6" },
                  { role: "PLANIFICADOR" as AgentRole, bg: "#E7DCFF", rot: "-rotate-2" },
                  { role: "RESERVADOR" as AgentRole, bg: "#FCE895", rot: "rotate-2" },
                  { role: "COBRADOR" as AgentRole, bg: "#CBEFD8", rot: "rotate-6" },
                ] as const
              ).map((item, idx) => (
                <div
                  key={item.role}
                  className={`flex flex-col items-center transition-transform ${item.rot}`}
                >
                  <div
                    className="flex h-14 w-14 items-center justify-center rounded-[20px] border-2 border-[#111318] translate-y-2"
                    style={{ backgroundColor: item.bg }}
                  >
                    <AgentDotSprite
                      role={item.role}
                      size={38}
                      animate
                      animationDelayMs={idx * 180}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Tarjeta de factura y transparencia total */}
            <div className="relative z-10 flex max-h-[82vh] flex-col overflow-hidden rounded-[32px] border-2 border-[#111318] bg-[#F8F6F0]">
              {/* Encabezado de factura */}
              <div className="flex items-start justify-between gap-3 border-b border-[#111318]/10 bg-white px-6 pb-4 pt-7">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#CBEFD8] px-3 py-0.5 text-[11px] font-bold text-[#111318]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Parkin cerrado al 100% · Transparencia total
                  </span>
                  <h2 className="mt-1.5 font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#111318]">
                    {room.title}
                  </h2>
                  <p className="font-mono text-xs text-[#111318]/60">
                    {simulatedUrl} · Código {room.booking?.confirmationCode ?? "PK-OK"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowParkinDetails(false)}
                  className="rounded-full bg-[#F8F6F0] p-2 text-[#111318] transition hover:bg-[#EFECE4]"
                  title="Cerrar detalles"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Cuerpo scrolleable con todos los detalles y factura */}
              <div className="flex-1 space-y-4 overflow-y-auto p-6">
                {/* 1. Resumen de lugar y decisiones de los agentes */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-[22px] border border-[#111318]/10 bg-[#FCE895] p-4 text-xs">
                    <p className="font-bold uppercase tracking-wider text-[#111318]/60">
                      Lugar reservado
                    </p>
                    <p className="mt-1 text-base font-extrabold text-[#111318]">
                      {room.booking?.venueName ?? "Por confirmar"}
                    </p>
                    <p className="mt-1 text-[#111318]/80">
                      {room.booking?.address}
                    </p>
                    <p className="mt-1.5 font-mono font-bold text-[#111318]">
                      {room.booking?.dateTime} · {room.participants.length} personas
                    </p>
                  </div>

                  <div className="rounded-[22px] border border-[#111318]/10 bg-[#E7DCFF] p-4 text-xs">
                    <p className="font-bold uppercase tracking-wider text-[#111318]/60">
                      Auditoría de decisiones
                    </p>
                    <ul className="mt-1.5 space-y-1 font-medium text-[#111318]">
                      <li>
                        • Puntaje ganador:{" "}
                        <strong className="font-mono">
                          {room.rankedVenues[0]?.totalScore ?? 96}/100
                        </strong>{" "}
                        (35/30/20/15)
                      </li>
                      <li>
                        • Vetos duros respetados:{" "}
                        <strong>
                          {room.participants
                            .flatMap((p) => p.preferences.vetoes)
                            .map((v) => `no ${v}`)
                            .join(", ") || "Ninguno"}
                        </strong>
                      </li>
                      <li>
                        • Lugares descartados por veto:{" "}
                        <strong className="font-mono">
                          {
                            room.rankedVenues.filter(
                              (v) => v.disqualifiedBy.length > 0
                            ).length
                          }
                        </strong>
                      </li>
                      <li>
                        • Eventos ejecutados por agentes:{" "}
                        <strong className="font-mono">
                          {room.agentLogs.length}
                        </strong>
                      </li>
                    </ul>
                  </div>
                </div>

                {/* 2. Factura detallada 100% transparente */}
                {room.paymentPlan && (
                  <div className="rounded-[24px] border border-[#111318]/15 bg-white p-5">
                    <div className="mb-3 flex items-center justify-between border-b border-dashed border-[#111318]/20 pb-3">
                      <div>
                        <h3 className="font-[family-name:var(--font-display)] text-base font-extrabold text-[#111318]">
                          Factura y Comprobantes Individuales
                        </h3>
                        <p className="text-xs text-[#111318]/60">
                          Split{" "}
                          {room.paymentPlan.splitMode === "EQUAL"
                            ? "equitativo"
                            : "personalizado"}{" "}
                          · Todos los pagos verificados
                        </p>
                      </div>
                      <span className="rounded-full bg-[#111318] px-3 py-1 font-mono text-xs font-bold text-[#CBEFD8]">
                        PAGADO 100%
                      </span>
                    </div>

                    {/* Líneas de factura */}
                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between text-[#111318]/75">
                        <span>
                          Consumo estimado ({room.participants.length} personas)
                        </span>
                        <span className="font-mono font-semibold text-[#111318]">
                          ${room.paymentPlan.subtotal.toFixed(2)}{" "}
                          {room.paymentPlan.currency}
                        </span>
                      </div>
                      <div className="flex justify-between text-[#111318]/75">
                        <span>Propina ({room.paymentPlan.tipPercent}%)</span>
                        <span className="font-mono font-semibold text-[#111318]">
                          $
                          {(
                            room.paymentPlan.total - room.paymentPlan.subtotal
                          ).toFixed(2)}{" "}
                          {room.paymentPlan.currency}
                        </span>
                      </div>
                      <div className="mt-2 flex justify-between border-t border-dashed border-[#111318]/20 pt-2 text-sm font-extrabold text-[#111318]">
                        <span>Total saldado</span>
                        <span className="font-mono">
                          ${room.paymentPlan.total.toFixed(2)}{" "}
                          {room.paymentPlan.currency}
                        </span>
                      </div>
                    </div>

                    {/* Recibos individuales */}
                    <div className="mt-4 space-y-2">
                      {room.paymentPlan.items.map((item, idx) => (
                        <div
                          key={item.participantId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#111318]/10 bg-[#F8F6F0] px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-bold text-[#111318]">
                              {item.participantName}
                            </p>
                            <p className="font-mono text-[10px] text-[#111318]/55">
                              Recibo #PK-{room.id.toUpperCase()}-0{idx + 1} ·{" "}
                              {item.paidAt
                                ? formatShortTime(item.paidAt)
                                : "Confirmado"}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-[#111318]">
                              ${item.amount.toFixed(2)} {room.paymentPlan?.currency}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#CBEFD8] px-2.5 py-0.5 text-[10px] font-bold text-[#111318]">
                              <CheckCircle2 className="h-3 w-3" />
                              Pagado
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer de acciones finales */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#111318]/10 bg-white px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setShowParkinDetails(false)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#111318]/20 bg-[#F8F6F0] px-4 py-2 text-xs font-bold text-[#111318] hover:bg-[#EFECE4]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Volver al chat de Juan
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRunId((n) => n + 1)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FCE895] px-4 py-2 text-xs font-bold text-[#111318] hover:bg-[#F5D75E]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Repetir recorrido
                  </button>
                  <Link
                    href={`/r/${room.id}`}
                    target="_blank"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#111318] px-4 py-2 text-xs font-bold text-white hover:bg-[#262B36]"
                  >
                    Abrir sala real
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
