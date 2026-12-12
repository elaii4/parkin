/**
 * =============================================================================
 * RECORRIDO AUTOMÁTICO MULTIPANEL END-TO-END — PARKIN
 * =============================================================================
 * QUÉ HACE:
 *   Ejecuta el flujo real de negocio de Parkin de principio a fin contra las
 *   APIs reales (`/api/rooms`, `/api/rooms/[id]/actions`, `/api/rooms/[id]/messages`),
 *   mostrando simultáneamente:
 *     - Ventana 1: Organizador (Eli) — crea la sala, aprueba el ganador y paga.
 *     - Ventana 2: Invitada (Ana) — se abre al compartir el link `/r/[id]`,
 *       ingresa sin login, envía presupuesto + veto duro ("cero mariscos") y paga.
 *     - Ventana 3: Invitado (Luis) — se abre por link `/r/[id]`, dispara quórum
 *       75% -> Planificador ponderado, recibe nudge del Cobrador y paga.
 *     - Panel Central de Agentes (`AgentPanel`): muestra en tiempo real
 *       preferencias, algoritmo 35/30/20/15, reserva `.ics`, cobros/QR y el
 *       cierre al 100% ("¿Se arma el parkin? ¡Ya quedó!").
 * =============================================================================
 */

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Pause,
  Play,
  RotateCcw,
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
import { AgentDotSprite } from "./AgentDotSprite";
import { AgentPanel } from "./AgentPanel";
import { QrCodeSvg } from "./QrCodeSvg";

interface MultipanelSimulationProps {
  onBackToSplash: () => void;
}

const TOTAL_STEPS = 12;

/** Limpia cualquier Markdown para mostrar conversación natural en las mini-ventanas. */
function cleanNatural(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/(?:^|\s)#(\d+)\b[:.)-]?\s*/g, "\n$1. ")
    .trim();
}

/**
 * Mini-ventana de navegador sincronizada desde la perspectiva de un participante.
 * Muestra barra de URL real `/r/[roomId]`, mensajes con perspectiva propia,
 * indicador de escritura en vivo y estado de pago individual.
 */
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

  const fakeOrigin =
    typeof window !== "undefined" ? window.location.host : "parkin.app";

  return (
    <div
      className={`flex h-[390px] flex-col overflow-hidden rounded-[26px] border bg-white transition-all duration-300 ${
        isHighlighted
          ? "border-[#111318] ring-4 ring-[#FCE895]/70"
          : "border-[#111318]/15"
      }`}
    >
      {/* Barra superior estilo ventana de navegador */}
      <div
        className="flex items-center justify-between gap-2 border-b border-[#111318]/10 px-3.5 py-2.5"
        style={{ backgroundColor: accentBg }}
      >
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#111318]/25" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#111318]/25" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#111318]/25" />
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full bg-white/85 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#111318]">
          <Globe className="h-3 w-3 shrink-0 text-[#111318]/50" />
          <span className="truncate">
            {fakeOrigin}/r/{room.id}
          </span>
        </div>

        <span className="shrink-0 rounded-full bg-[#111318] px-2.5 py-0.5 text-[10px] font-bold text-white">
          {participantName} · {roleLabel}
        </span>
      </div>

      {/* Estado rápido del participante (pago / preferencias) */}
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

      {/* Hilo de chat visto desde esta ventana */}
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
                className={`max-w-[84%] ${
                  isSelf ? "items-end" : "items-start"
                } flex flex-col`}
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

      {/* Simulador de input inferior mostrando cuando este usuario escribe */}
      <div className="border-t border-[#111318]/10 bg-[#FAF8F4] px-3 py-2">
        <div className="truncate rounded-full border border-[#111318]/15 bg-white px-3 py-1.5 text-[11px] text-[#111318]">
          {typingDraft ? (
            <span className="font-medium text-[#111318]">
              {typingDraft}
              <span className="ml-0.5 inline-block h-3 w-0.5 animate-pulse bg-[#111318] align-middle" />
            </span>
          ) : (
            <span className="text-[#111318]/40">
              Conectado como {participantName}...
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
  const [step, setStep] = useState(0);
  const [caption, setCaption] = useState(
    "Iniciando simulación completa del flujo de negocio..."
  );
  const [openGuestWindows, setOpenGuestWindows] = useState<number>(0); // 0 -> 1 (Ana) -> 2 (Ana + Luis)
  const [activeSpeaker, setActiveSpeaker] = useState<string>("Eli");
  const [typingByUser, setTypingByUser] = useState<Record<string, string>>({});
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [runId, setRunId] = useState(1);
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState(false);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const speedRef = useRef(speed);
  speedRef.current = speed;

  /** Espera respetando pausa y multiplicador de velocidad (1x / 2x). */
  async function smartWait(ms: number, isCancelled: () => boolean) {
    let elapsed = 0;
    const slice = 100;
    while (elapsed < ms) {
      if (isCancelled()) return;
      await new Promise((r) => setTimeout(r, slice));
      if (!pausedRef.current) {
        elapsed += slice * speedRef.current;
      }
    }
  }

  /** Simula tecleo realista dentro de la ventana de un participante específico. */
  async function simulateTyping(
    userName: string,
    fullText: string,
    isCancelled: () => boolean
  ) {
    setActiveSpeaker(userName);
    const chunkSize = 4;
    for (let i = chunkSize; i <= fullText.length; i += chunkSize) {
      if (isCancelled()) return;
      setTypingByUser((prev) => ({
        ...prev,
        [userName]: fullText.slice(0, i),
      }));
      await smartWait(65, isCancelled);
    }
    setTypingByUser((prev) => ({ ...prev, [userName]: fullText }));
    await smartWait(350, isCancelled);
    setTypingByUser((prev) => ({ ...prev, [userName]: "" }));
  }

  // ===========================================================================
  // MOTOR DE SECUENCIA AUTOMÁTICA DE 12 PASOS CONTRA EL BACKEND REAL
  // ===========================================================================
  useEffect(() => {
    let cancelled = false;
    const isCancelled = () => cancelled;

    async function runFullFlow() {
      setFinished(false);
      setOpenGuestWindows(0);
      setRoom(null);
      setTypingByUser({});

      // PASO 1: Crear sala real como Organizador (Eli) y generar Link + QR
      setStep(1);
      setActiveSpeaker("Eli");
      setCaption(
        "Paso 1/12 — Eli crea el plan «Parkin del Sábado» y genera el link compartible + QR."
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
      await smartWait(1700, isCancelled);

      // PASO 2: Se abre Ventana 2 — Ana entra por el link compartible sin login
      setStep(2);
      setActiveSpeaker("Ana");
      setOpenGuestWindows(1);
      setCaption(
        `Paso 2/12 — Se abre Ventana 2: Ana entra por el link /r/${current.id} sin crear cuenta.`
      );
      setBusy(true);
      const anaJoin = await dispatchRoomAction(current.id, {
        type: "JOIN_GUEST",
        name: "Ana",
      });
      if (cancelled) return;
      current = anaJoin.data;
      setRoom(current);
      setBusy(false);
      await smartWait(1400, isCancelled);

      // PASO 3: Se abre Ventana 3 — Luis (y Sofía) entran por el link compartible
      setStep(3);
      setActiveSpeaker("Luis");
      setOpenGuestWindows(2);
      setCaption(
        `Paso 3/12 — Se abre Ventana 3: Luis y Sofía entran por el mismo link /r/${current.id}. Todos coordinan en vivo.`
      );
      setBusy(true);
      const luisJoin = await dispatchRoomAction(current.id, {
        type: "JOIN_GUEST",
        name: "Luis",
      });
      if (cancelled) return;
      current = luisJoin.data;
      const sofiaJoin = await dispatchRoomAction(current.id, {
        type: "JOIN_GUEST",
        name: "Sofía",
      });
      if (cancelled) return;
      current = sofiaJoin.data;
      setRoom(current);
      setBusy(false);
      await smartWait(1600, isCancelled);

      const eli = current.participants.find((p) => p.name === "Eli")!;
      const ana = current.participants.find((p) => p.name === "Ana")!;
      const luis = current.participants.find((p) => p.name === "Luis")!;
      const sofia = current.participants.find((p) => p.name === "Sofía")!;

      // PASO 4: Eli envía sus preferencias en Ventana 1
      setStep(4);
      setCaption(
        "Paso 4/12 — Eli escribe sus preferencias en lenguaje natural; el Encuestador las estructura en vivo."
      );
      const eliMsg =
        "Por mí hasta $28 en Casco Viejo, algo rooftop o chill a las 8pm.";
      await simulateTyping("Eli", eliMsg, isCancelled);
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
      await smartWait(1500, isCancelled);

      // PASO 5: Ana envía sus preferencias + VETO DURO ("cero mariscos") en Ventana 2
      setStep(5);
      setCaption(
        "Paso 5/12 — Ana responde desde su ventana con un veto duro («cero mariscos»)."
      );
      const anaMsg =
        "Máximo $25 por Casco Viejo, tapas o rooftop a las 8pm. Cero mariscos porfa!";
      await simulateTyping("Ana", anaMsg, isCancelled);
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
      await smartWait(1600, isCancelled);

      // PASO 6: Encuestador manda nudge automático a Luis y Sofía (rezagados)
      setStep(6);
      setActiveSpeaker("SISTEMA");
      setCaption(
        "Paso 6/12 — El Encuestador detecta que Luis y Sofía no responden y les envía un nudge automático."
      );
      setBusy(true);
      current = (
        await dispatchRoomAction(current.id, { type: "NUDGE_PENDING" })
      ).data;
      if (cancelled) return;
      setRoom(current);
      setBusy(false);
      await smartWait(1700, isCancelled);

      // PASO 7: Luis responde en Ventana 3 -> alcanza Quórum 75% -> Planificador ponderado!
      setStep(7);
      setCaption(
        "Paso 7/12 — Luis responde en Ventana 3 → Quórum 75% alcanzado → El Planificador filtra vetos y ejecuta el algoritmo 35/30/20/15."
      );
      const luisMsg =
        "Me sirve hasta $25 en Casco Viejo o San Francisco, ambiente chill a las 8pm.";
      await simulateTyping("Luis", luisMsg, isCancelled);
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
      await smartWait(2800, isCancelled);

      // PASO 8: Eli aprueba el lugar #1 -> Reservador confirma mesa (.ics) + Cobrador arma split
      setStep(8);
      setActiveSpeaker("Eli");
      const winner = current.rankedVenues.find(
        (v) => v.disqualifiedBy.length === 0
      )?.venue;
      setCaption(
        `Paso 8/12 — Eli aprueba "${winner?.name ?? "el ganador"}" → Reservador genera código PK + .ics y pasa la posta al Cobrador.`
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
      await smartWait(2400, isCancelled);

      // PASO 9: Eli y Ana pagan desde sus ventanas
      setStep(9);
      setActiveSpeaker("Eli");
      setCaption(
        "Paso 9/12 — Eli y Ana confirman sus pagos desde sus ventanas (50% recaudado)."
      );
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
      await smartWait(1100, isCancelled);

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
      await smartWait(1500, isCancelled);

      // PASO 10: Cobrador recuerda selectivamente solo a morosos (Luis y Sofía)
      setStep(10);
      setActiveSpeaker("SISTEMA");
      setCaption(
        "Paso 10/12 — El Cobrador detecta morosos y envía recordatorio únicamente a Luis y Sofía."
      );
      setBusy(true);
      current = (await dispatchRoomAction(current.id, { type: "NUDGE_UNPAID" }))
        .data;
      if (cancelled) return;
      setRoom(current);
      setBusy(false);
      await smartWait(1700, isCancelled);

      // PASO 11: Luis paga desde Ventana 3
      setStep(11);
      setActiveSpeaker("Luis");
      setCaption("Paso 11/12 — Luis escanea su QR y marca «Ya pagué» (75%).");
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
      await smartWait(1300, isCancelled);

      // PASO 12: Sofía completa el 100% -> "¡Ya quedó!"
      setStep(12);
      setActiveSpeaker("SISTEMA");
      setCaption(
        "Paso 12/12 — Sofía completa el último pago → 100% saldado. ¿Se arma el parkin? ¡Ya quedó!"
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
      setFinished(true);
    }

    runFullFlow().catch(() => {
      if (!cancelled) setBusy(false);
    });

    return () => {
      cancelled = true;
    };
  }, [runId]);

  const progressPct = Math.round((step / TOTAL_STEPS) * 100);
  const shareableUrl =
    room && typeof window !== "undefined"
      ? `${window.location.origin}/r/${room.id}`
      : room
      ? `/r/${room.id}`
      : "";

  return (
    <div className="min-h-screen bg-[#F8F6F0] text-[#111318]">
      {/* Barra superior de control del recorrido */}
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
              Recorrido Automático · {backendMode === "live" ? "API Real" : "Demo"}
            </span>
          </div>

          {/* Controles de reproducción */}
          <div className="flex flex-wrap items-center gap-2">
            {!finished && (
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
            )}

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

      {/* Cuerpo principal: Multipanel de 3 ventanas de usuario (izq) + Panel en Vivo de Agentes (der) */}
      <main className="mx-auto grid max-w-[1520px] gap-4 p-4 xl:grid-cols-12">
        {/* Columna izquierda (7 cols): Ventana del Organizador + 2 Ventanas de Invitados por link */}
        <div className="space-y-4 xl:col-span-7">
          {room && (
            <>
              {/* Tarjeta compacta de Link Compartible + QR activo */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[#111318]/10 bg-[#CBEFD8] px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#111318]/65">
                    Acceso compartido sin login ({room.participants.length} conectados)
                  </p>
                  <p className="truncate font-mono text-xs font-bold text-[#111318]">
                    {shareableUrl}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <QrCodeSvg payload={shareableUrl} sizeClass="h-12 w-12" />
                </div>
              </div>

              {/* Ventana 1: Organizador (Eli) */}
              <ParticipantWindow
                room={room}
                participantName="Eli"
                roleLabel="Organizador"
                accentBg="#FCE895"
                typingDraft={typingByUser["Eli"]}
                isHighlighted={activeSpeaker === "Eli"}
              />

              {/* 2 Ventanas adicionales que se abren dinámicamente al entrar por el link */}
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
                    <div className="flex h-[390px] items-center justify-center rounded-[26px] border border-dashed border-[#111318]/20 bg-white/60 p-6 text-center text-xs font-semibold text-[#111318]/50">
                      Esperando a que Luis abra el link compartido...
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Columna derecha (5 cols): Panel real en vivo de los 4 Agentes */}
        <div className="xl:col-span-5">
          {room && (
            <AgentPanel
              room={room}
              busy={busy}
              onAction={async (action) => {
                const res = await dispatchRoomAction(room.id, action);
                setRoom(res.data);
              }}
            />
          )}
        </div>
      </main>
    </div>
  );
}
