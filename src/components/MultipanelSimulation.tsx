/**
 * =============================================================================
 * RECORRIDO AUTOMÁTICO MULTIPANEL + RESUMEN SECUENCIAL POR AGENTE — PARKIN
 * =============================================================================
 * QUÉ HACE:
 *   Fase A (Pasos 1–12): Ejecuta el flujo real contra las APIs `/api/rooms/*`
 *     mostrando 3 ventanas de navegador sincronizadas con dominio realista
 *     `https://parkin.pa/sala/<id>` (Organizador Eli + 2 invitados por link:
 *     Ana y Luis) + feed de actividad en vivo.
 *   Fase B (Post-chat): Al terminar el flujo de chat, muestra secuencialmente
 *     el resultado de cada agente UNO DETRÁS DE OTRO:
 *       1. Encuestador (Preferencias capturadas y vetos)
 *       2. Planificador (Ranking ponderado 35/30/20/15 + vetos duros)
 *       3. Reservador (Reserva confirmada PK-XXXX + Mini Mapa + .ics)
 *       4. Cobrador (Tracker de pagos 100% + QRs + "¡Ya quedó!")
 *     Cada panel hace auto-scroll suave hasta el fondo y luego presiona
 *     automáticamente el botón `Siguiente →` ubicado en el lateral inferior derecho.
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

const TOTAL_CHAT_STEPS = 12;
const SIMULATED_DOMAIN = "parkin.pa";

const RECAP_SLIDES: Array<{
  role: AgentRole;
  title: string;
  subtitle: string;
}> = [
  {
    role: "ENCUESTADOR",
    title: "1. Encuestador — Preferencias y vetos capturados",
    subtitle:
      "Extrajo presupuesto, zonas, ambiente y vetos duros directamente de la conversación grupal sin formularios largos.",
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
      "Emitió el código PK, ubicó el lugar en el mapa y dejó lista la invitación de calendario para los 4.",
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

/** Ventana de navegador simulada con dominio realista `parkin.pa/sala/<id>`. */
function ParticipantWindow({
  room,
  participantName,
  roleLabel,
  accentBg,
  typingDraft,
  isHighlighted,
}: {
  room: RoomState;
  participantName: string;
  roleLabel: string;
  accentBg: string;
  typingDraft?: string;
  isHighlighted: boolean;
}) {
  const endRef = useRef<HTMLDivElement | null>(null);
  const participant = room.participants.find(
    (p) => p.name.toLowerCase() === participantName.toLowerCase()
  );
  const paymentItem = room.paymentPlan?.items.find(
    (i) => i.participantId === participant?.id
  );

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [room.messages.length, typingDraft]);

  return (
    <div
      className={`flex h-[375px] flex-col overflow-hidden rounded-[26px] border bg-white transition-all duration-300 ${
        isHighlighted
          ? "border-[#111318] ring-4 ring-[#FCE895]/75"
          : "border-[#111318]/15"
      }`}
    >
      {/* Barra superior estilo navegador con dominio real simulado */}
      <div
        className="flex items-center justify-between gap-2 border-b border-[#111318]/10 px-3.5 py-2.5"
        style={{ backgroundColor: accentBg }}
      >
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#111318]/25" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#111318]/25" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#111318]/25" />
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#111318]">
          <Globe className="h-3 w-3 shrink-0 text-[#111318]/50" />
          <span className="truncate">
            https://{SIMULATED_DOMAIN}/sala/{room.id}
          </span>
        </div>

        <span className="shrink-0 rounded-full bg-[#111318] px-2.5 py-0.5 text-[10px] font-bold text-white">
          {participantName} · {roleLabel}
        </span>
      </div>

      {/* Estado de pago por participante */}
      {paymentItem && (
        <div className="flex items-center justify-between border-b border-[#111318]/10 bg-[#FAF8F4] px-3.5 py-1.5 text-[11px]">
          <span className="font-semibold text-[#111318]/70">
            Tu parte:{" "}
            <strong className="font-mono text-[#111318]">
              ${paymentItem.amount.toFixed(2)} {room.currency}
            </strong>
          </span>
          {paymentItem.status === "PAID" ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#CBEFD8] px-2 py-0.5 text-[10px] font-bold text-[#111318]">
              <CheckCircle2 className="h-3 w-3" />
              Pagado
            </span>
          ) : (
            <span className="rounded-full bg-[#FCE895] px-2 py-0.5 text-[10px] font-bold text-[#111318]">
              Pendiente
            </span>
          )}
        </div>
      )}

      {/* Mensajes vistos desde la perspectiva de este usuario */}
      <div className="flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3">
        {room.messages.map((msg) => {
          const isAgent = msg.senderType === "AGENT";
          const isSelf =
            !isAgent &&
            msg.senderName.toLowerCase() === participantName.toLowerCase();
          const role: AgentRole = msg.agentRole ?? "SISTEMA";
          const meta = AGENT_META[role];

          return (
            <div
              key={msg.id}
              className={`flex items-end gap-1.5 ${
                isSelf ? "justify-end" : "justify-start"
              }`}
            >
              {!isSelf && (
                <div
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[#111318]/10 ${
                    isAgent ? meta.bubbleClass : "bg-[#F8F6F0]"
                  }`}
                >
                  {isAgent ? (
                    <AgentDotSprite role={role} size={16} />
                  ) : (
                    <User className="h-3 w-3 text-[#111318]/60" />
                  )}
                </div>
              )}

              <div
                className={`flex max-w-[84%] flex-col ${
                  isSelf ? "items-end" : "items-start"
                }`}
              >
                <span className="mb-0.5 px-1 text-[9.5px] font-semibold text-[#111318]/55">
                  {isAgent ? meta.label : msg.senderName} ·{" "}
                  {formatShortTime(msg.timestamp)}
                </span>
                <div
                  className={`whitespace-pre-line border px-3 py-2 text-[11.5px] leading-snug ${
                    isAgent
                      ? `${meta.bubbleClass} rounded-2xl rounded-bl-sm text-[#111318]`
                      : isSelf
                      ? "rounded-2xl rounded-br-sm border-[#111318] bg-[#111318] text-white"
                      : "rounded-2xl rounded-bl-sm border-[#111318]/10 bg-[#F8F6F0] text-[#111318]"
                  }`}
                >
                  {cleanNatural(msg.content)}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {/* Input simulado */}
      <div className="border-t border-[#111318]/10 bg-[#FAF8F4] px-3 py-2">
        <div className="truncate rounded-full border border-[#111318]/15 bg-white px-3 py-1.5 text-[11px] text-[#111318]">
          {typingDraft ? (
            <span className="font-medium text-[#111318]">
              {typingDraft}
              <span className="ml-0.5 inline-block h-3 w-0.5 animate-pulse bg-[#111318] align-middle" />
            </span>
          ) : (
            <span className="text-[#111318]/40">
              Conectado en {SIMULATED_DOMAIN} como {participantName}...
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function MultipanelSimulation({
  onBackToSplash,
}: MultipanelSimulationProps) {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [backendMode, setBackendMode] = useState<BackendMode>("live");
  const [stageMode, setStageMode] = useState<"chat" | "recap">("chat");
  const [recapIndex, setRecapIndex] = useState(0);
  const [pressingNext, setPressingNext] = useState(false);

  const [step, setStep] = useState(0);
  const [caption, setCaption] = useState(
    "Iniciando simulación completa del flujo de negocio..."
  );
  const [openGuestWindows, setOpenGuestWindows] = useState<number>(0);
  const [activeSpeaker, setActiveSpeaker] = useState<string>("Eli");
  const [typingByUser, setTypingByUser] = useState<Record<string, string>>({});
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [runId, setRunId] = useState(1);
  const [busy, setBusy] = useState(false);

  const recapScrollRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const speedRef = useRef(speed);
  speedRef.current = speed;

  const smartWait = useCallback(
    async (ms: number, isCancelled: () => boolean) => {
      let elapsed = 0;
      const slice = 100;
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

  // ===========================================================================
  // FASE A: SECUENCIA AUTOMÁTICA DE 12 PASOS EN LAS 3 VENTANAS DE CHAT
  // ===========================================================================
  useEffect(() => {
    let cancelled = false;
    const isCancelled = () => cancelled;

    async function simulateTyping(userName: string, fullText: string) {
      setActiveSpeaker(userName);
      const chunkSize = 4;
      for (let i = chunkSize; i <= fullText.length; i += chunkSize) {
        if (isCancelled()) return;
        setTypingByUser((prev) => ({
          ...prev,
          [userName]: fullText.slice(0, i),
        }));
        await smartWait(55, isCancelled);
      }
      setTypingByUser((prev) => ({ ...prev, [userName]: fullText }));
      await smartWait(300, isCancelled);
      setTypingByUser((prev) => ({ ...prev, [userName]: "" }));
    }

    async function runFullFlow() {
      setStageMode("chat");
      setRecapIndex(0);
      setOpenGuestWindows(0);
      setRoom(null);
      setTypingByUser({});

      // PASO 1: Eli crea la sala y genera el link parkin.pa/sala/<id> + QR
      setStep(1);
      setActiveSpeaker("Eli");
      setCaption(
        "Paso 1/12 — Eli crea «Parkin del Sábado» y genera el link compartible + QR."
      );
      setBusy(true);
      const createdRes = await createRoom({
        title: "Parkin del Sábado",
        city: "Ciudad de Panamá",
        currency: "USD",
        targetDate: "Hoy sábado",
        organizerName: "Eli",
        guestNames: [],
        useDemoPreset: false,
      });
      if (cancelled) return;
      let current = createdRes.data;
      setBackendMode(createdRes.mode);
      setRoom(current);
      setBusy(false);
      await smartWait(1400, isCancelled);

      // PASO 2: Se abre Ventana 2 — Ana entra por el link
      setStep(2);
      setActiveSpeaker("Ana");
      setOpenGuestWindows(1);
      setCaption(
        `Paso 2/12 — Se abre Ventana 2: Ana entra por https://${SIMULATED_DOMAIN}/sala/${current.id} sin login.`
      );
      setBusy(true);
      current = (
        await dispatchRoomAction(current.id, { type: "JOIN_GUEST", name: "Ana" })
      ).data;
      if (cancelled) return;
      setRoom(current);
      setBusy(false);
      await smartWait(1200, isCancelled);

      // PASO 3: Se abre Ventana 3 — Luis y Sofía entran por el link
      setStep(3);
      setActiveSpeaker("Luis");
      setOpenGuestWindows(2);
      setCaption(
        `Paso 3/12 — Se abre Ventana 3: Luis y Sofía se unen desde https://${SIMULATED_DOMAIN}/sala/${current.id}.`
      );
      setBusy(true);
      current = (
        await dispatchRoomAction(current.id, { type: "JOIN_GUEST", name: "Luis" })
      ).data;
      if (cancelled) return;
      current = (
        await dispatchRoomAction(current.id, { type: "JOIN_GUEST", name: "Sofía" })
      ).data;
      if (cancelled) return;
      setRoom(current);
      setBusy(false);
      await smartWait(1300, isCancelled);

      const eli = current.participants.find((p) => p.name === "Eli")!;
      const ana = current.participants.find((p) => p.name === "Ana")!;
      const luis = current.participants.find((p) => p.name === "Luis")!;
      const sofia = current.participants.find((p) => p.name === "Sofía")!;

      // PASO 4: Eli envía preferencias
      setStep(4);
      setCaption("Paso 4/12 — Eli escribe sus preferencias desde Ventana 1.");
      const eliMsg =
        "Por mí hasta $28 en Casco Viejo, algo rooftop o chill a las 8pm.";
      await simulateTyping("Eli", eliMsg);
      if (cancelled) return;
      setBusy(true);
      current = (
        await sendRoomMessage(current.id, {
          senderId: eli.id,
          senderName: eli.name,
          content: eliMsg,
        })
      ).data;
      if (cancelled) return;
      setRoom(current);
      setBusy(false);
      await smartWait(1200, isCancelled);

      // PASO 5: Ana envía preferencias + veto duro ("cero mariscos")
      setStep(5);
      setCaption(
        "Paso 5/12 — Ana responde en Ventana 2 con veto duro («cero mariscos»)."
      );
      const anaMsg =
        "Máximo $25 por Casco Viejo, tapas o rooftop a las 8pm. Cero mariscos porfa!";
      await simulateTyping("Ana", anaMsg);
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
      await smartWait(1200, isCancelled);

      // PASO 6: Encuestador manda nudge a rezagados
      setStep(6);
      setActiveSpeaker("SISTEMA");
      setCaption(
        "Paso 6/12 — Encuestador envía recordatorio automático a Luis y Sofía."
      );
      setBusy(true);
      current = (
        await dispatchRoomAction(current.id, { type: "NUDGE_PENDING" })
      ).data;
      if (cancelled) return;
      setRoom(current);
      setBusy(false);
      await smartWait(1300, isCancelled);

      // PASO 7: Luis responde -> Quórum 75% -> Planificador ponderado
      setStep(7);
      setCaption(
        "Paso 7/12 — Luis responde en Ventana 3 → Quórum 75% → Planificador pondera 35/30/20/15."
      );
      const luisMsg =
        "Me sirve hasta $25 en Casco Viejo o San Francisco, ambiente chill a las 8pm.";
      await simulateTyping("Luis", luisMsg);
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
      await smartWait(1800, isCancelled);

      // PASO 8: Eli aprueba ganador -> Reservador (.ics + mapa) + Cobrador
      setStep(8);
      setActiveSpeaker("Eli");
      const winner = current.rankedVenues.find(
        (v) => v.disqualifiedBy.length === 0
      )?.venue;
      setCaption(
        `Paso 8/12 — Eli aprueba "${winner?.name ?? "el ganador"}" → Reservador confirma mesa y Cobrador arma el split.`
      );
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
      await smartWait(1600, isCancelled);

      // PASO 9: Eli y Ana pagan
      setStep(9);
      setActiveSpeaker("Eli");
      setCaption("Paso 9/12 — Eli y Ana confirman sus pagos (50%).");
      setBusy(true);
      current = (
        await dispatchRoomAction(current.id, {
          type: "MARK_PAID",
          participantId: eli.id,
        })
      ).data;
      if (cancelled) return;
      setRoom(current);
      setBusy(false);
      await smartWait(800, isCancelled);

      setActiveSpeaker("Ana");
      setBusy(true);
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

      // PASO 10: Cobrador recuerda a morosos
      setStep(10);
      setActiveSpeaker("SISTEMA");
      setCaption(
        "Paso 10/12 — Cobrador recuerda selectivamente solo a Luis y Sofía."
      );
      setBusy(true);
      current = (await dispatchRoomAction(current.id, { type: "NUDGE_UNPAID" }))
        .data;
      if (cancelled) return;
      setRoom(current);
      setBusy(false);
      await smartWait(1200, isCancelled);

      // PASO 11: Luis paga
      setStep(11);
      setActiveSpeaker("Luis");
      setCaption("Paso 11/12 — Luis paga desde Ventana 3 (75%).");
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
      await smartWait(1000, isCancelled);

      // PASO 12: Sofía paga -> 100% -> Pasa automáticamente al Resumen Secuencial por Agente
      setStep(12);
      setActiveSpeaker("SISTEMA");
      setCaption(
        "Paso 12/12 — ¡100% saldado! Mostrando ahora lo que hizo cada agente paso a paso..."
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
      await smartWait(1400, isCancelled);
      if (cancelled) return;

      // Abre Fase B: paneles secuenciales uno detrás de otro
      setStageMode("recap");
      setRecapIndex(0);
    }

    runFullFlow().catch(() => {
      if (!cancelled) setBusy(false);
    });

    return () => {
      cancelled = true;
    };
  }, [runId, smartWait]);

  // ===========================================================================
  // FASE B: AUTO-SCROLL HASTA ABAJO + AUTO-CLICK EN "SIGUIENTE →"
  // ===========================================================================
  useEffect(() => {
    if (stageMode !== "recap") return;
    let cancelled = false;
    const isCancelled = () => cancelled;

    async function autoScrollAndAdvance() {
      const container = recapScrollRef.current;
      if (container) {
        container.scrollTop = 0;
      }
      setPressingNext(false);
      setCaption(
        `Resumen por agente (${recapIndex + 1}/${RECAP_SLIDES.length}) — ${
          RECAP_SLIDES[recapIndex].title
        }`
      );

      // Pausa breve arriba para leer el título
      await smartWait(1200, isCancelled);
      if (cancelled) return;

      // Auto-scroll suave hasta llegar al final del panel actual
      if (container) {
        const maxScroll = container.scrollHeight - container.clientHeight;
        if (maxScroll > 10) {
          const steps = 40;
          for (let s = 1; s <= steps; s++) {
            if (cancelled) return;
            container.scrollTop = (maxScroll * s) / steps;
            await smartWait(55, isCancelled);
          }
        }
      }

      // Pausa al final antes de accionar el botón "Siguiente"
      await smartWait(1300, isCancelled);
      if (cancelled) return;

      if (recapIndex < RECAP_SLIDES.length - 1) {
        // Efecto visual de clic en el botón "Siguiente" en la esquina inferior derecha
        setPressingNext(true);
        await smartWait(380, isCancelled);
        if (cancelled) return;
        setPressingNext(false);
        setRecapIndex((prev) => Math.min(RECAP_SLIDES.length - 1, prev + 1));
      } else {
        setCaption(
          "¡Recorrido completo al 100%! ¿Se arma el parkin? ¡Ya quedó!"
        );
      }
    }

    autoScrollAndAdvance();
    return () => {
      cancelled = true;
    };
  }, [stageMode, recapIndex, smartWait]);

  const progressPct =
    stageMode === "chat"
      ? Math.round((step / (TOTAL_CHAT_STEPS + RECAP_SLIDES.length)) * 100)
      : Math.round(
          ((TOTAL_CHAT_STEPS + recapIndex + 1) /
            (TOTAL_CHAT_STEPS + RECAP_SLIDES.length)) *
            100
        );

  const simulatedUrl = room
    ? `https://${SIMULATED_DOMAIN}/sala/${room.id}`
    : `https://${SIMULATED_DOMAIN}/sala/...`;

  const currentSlide = RECAP_SLIDES[recapIndex];
  const slideMeta = AGENT_META[currentSlide.role];
  const respondedCount =
    room?.participants.filter((p) => p.preferences.responded).length ?? 0;

  return (
    <div className="min-h-screen bg-[#F8F6F0] text-[#111318]">
      {/* Barra superior de control */}
      <header className="sticky top-0 z-30 border-b border-[#111318]/10 bg-[#F8F6F0]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1520px] flex-wrap items-center justify-between gap-3 px-4 py-3">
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
              {stageMode === "chat"
                ? `Conversación Multipanel · ${backendMode === "live" ? "API Real" : "Demo"}`
                : `Resultados por Agente (${recapIndex + 1}/${RECAP_SLIDES.length})`}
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
          <div className="mx-auto flex max-w-[1520px] flex-col gap-1.5">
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

      {/* =====================================================================
          FASE A: VENTANAS MULTIPANEL DEL CHAT + ACTIVIDAD EN VIVO
         ===================================================================== */}
      {stageMode === "chat" && room && (
        <main className="mx-auto grid max-w-[1520px] gap-4 p-4 xl:grid-cols-12">
          {/* Izquierda (8 cols): Link parkin.pa + 3 Ventanas simultáneas */}
          <div className="space-y-4 xl:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[#111318]/10 bg-[#CBEFD8] px-4 py-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#111318]/65">
                  Link de invitación compartido ({room.participants.length} conectados sin login)
                </p>
                <p className="truncate font-mono text-xs font-bold text-[#111318]">
                  {simulatedUrl}
                </p>
              </div>
              <QrCodeSvg payload={simulatedUrl} sizeClass="h-12 w-12" />
            </div>

            <ParticipantWindow
              room={room}
              participantName="Eli"
              roleLabel="Organizador"
              accentBg="#FCE895"
              typingDraft={typingByUser["Eli"]}
              isHighlighted={activeSpeaker === "Eli"}
            />

            {openGuestWindows > 0 && (
              <div className="grid gap-4 md:grid-cols-2">
                <ParticipantWindow
                  room={room}
                  participantName="Ana"
                  roleLabel="Entró por link"
                  accentBg="#D5E6FF"
                  typingDraft={typingByUser["Ana"]}
                  isHighlighted={activeSpeaker === "Ana"}
                />

                {openGuestWindows >= 2 ? (
                  <ParticipantWindow
                    room={room}
                    participantName="Luis"
                    roleLabel="Entró por link"
                    accentBg="#E7DCFF"
                    typingDraft={typingByUser["Luis"]}
                    isHighlighted={activeSpeaker === "Luis"}
                  />
                ) : (
                  <div className="flex h-[375px] items-center justify-center rounded-[26px] border border-dashed border-[#111318]/20 bg-white/60 p-6 text-center text-xs font-semibold text-[#111318]/50">
                    Abriendo ventana de Luis desde {simulatedUrl}...
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Derecha (4 cols): Actividad en vivo parpadeando en el color de cada agente */}
          <aside className="xl:col-span-4">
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

              <div className="max-h-[710px] space-y-2 overflow-y-auto pr-1">
                {[...room.agentLogs]
                  .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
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
          FASE B: RESUMEN SECUENCIAL POR AGENTE (AUTO-SCROLL + BOTÓN SIGUIENTE)
         ===================================================================== */}
      {stageMode === "recap" && room && (
        <main className="relative mx-auto max-w-4xl px-4 py-6 pb-24">
          {/* Píldoras de los 4 agentes para ver o saltar al que quieras */}
          <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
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
                      ? { backgroundColor: m.pulseBgHex, borderColor: m.accentHex }
                      : undefined
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                    isActive
                      ? "text-[#111318]"
                      : "border-[#111318]/10 bg-white text-[#111318]/55 hover:text-[#111318]"
                  }`}
                >
                  <AgentDotSprite role={s.role} size={18} animate={isActive} />
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Cabecera del agente en foco */}
          <div
            className="mb-4 flex items-center gap-3.5 rounded-[28px] border p-5"
            style={{
              backgroundColor: slideMeta.pulseBgHex,
              borderColor: `${slideMeta.accentHex}66`,
            }}
          >
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#111318]/10 bg-white">
              <AgentDotSprite role={currentSlide.role} size={38} animate />
            </div>
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-lg font-extrabold text-[#111318] sm:text-xl">
                {currentSlide.title}
              </h2>
              <p className="mt-0.5 text-xs font-medium text-[#111318]/75">
                {currentSlide.subtitle}
              </p>
            </div>
          </div>

          {/* Contenedor con auto-scroll suave mostrando el panel completo del agente actual */}
          <div
            ref={recapScrollRef}
            className="max-h-[58vh] space-y-4 overflow-y-auto rounded-[30px] border border-[#111318]/10 bg-white p-4"
          >
            {/* SLIDE 1: ENCUESTADOR — Preferencias capturadas */}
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
                              Org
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

            {/* SLIDE 2: PLANIFICADOR — Ranking ponderado completo */}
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

            {/* SLIDE 3: RESERVADOR — Reserva + Mini Mapa + .ics */}
            {recapIndex === 2 && room.booking && (
              <BookingCard booking={room.booking} />
            )}

            {/* SLIDE 4: COBRADOR — Tracker 100% + Banner "¡Ya quedó!" */}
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
                      Los 4 agentes completaron todo el flujo de punta a punta al
                      100%.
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

          {/* Botones flotantes en el lateral inferior derecho (Siguiente → / Anterior) */}
          <div className="fixed bottom-5 right-5 z-40 flex items-center gap-2">
            {recapIndex > 0 && (
              <button
                type="button"
                onClick={() => setRecapIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#111318]/20 bg-white px-4 py-3 text-xs font-bold text-[#111318] transition hover:bg-[#EFECE4]"
              >
                <ArrowLeft className="h-4 w-4" />
                Anterior
              </button>
            )}

            {recapIndex < RECAP_SLIDES.length - 1 ? (
              <button
                type="button"
                onClick={() =>
                  setRecapIndex((i) => Math.min(RECAP_SLIDES.length - 1, i + 1))
                }
                className={`inline-flex items-center gap-2 rounded-full bg-[#111318] px-6 py-3 font-[family-name:var(--font-display)] text-sm font-bold text-white transition-all ${
                  pressingNext
                    ? "scale-95 ring-4 ring-[#FCE895]"
                    : "hover:bg-[#262B36]"
                }`}
              >
                Siguiente
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStageMode("chat")}
                className="inline-flex items-center gap-2 rounded-full bg-[#111318] px-6 py-3 font-[family-name:var(--font-display)] text-sm font-bold text-[#FCE895] transition hover:bg-[#262B36]"
              >
                Ver chat multipanel
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </main>
      )}
    </div>
  );
}
