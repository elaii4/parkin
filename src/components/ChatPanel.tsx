/**
 * =============================================================================
 * PANEL DE CHAT GRUPAL CON ESCENARIO VIVO DE AGENTE — PERSONA 1 (FRONTEND)
 * =============================================================================
 * QUÉ HACE:
 *   Combina dos zonas en una tarjeta Bento unificada (`rounded-[28px]`):
 *     1. **Escenario del Agente Activo** (inspirado en referencia visual):
 *        - Fondo pastel atmosférico que transiciona según la fase actual.
 *        - Nuestro personaje pixel-art original (`AgentDotSprite`) en gran
 *          formato sobre una forma orgánica flotante.
 *        - Titular editorial de alto contraste + dial de barras verticales +
 *          selector en píldoras que resalta qué agente tiene la posta.
 *     2. **Hilo de Chat Grupal**:
 *        - Mensajes de los participantes y de los 4 agentes con respuestas
 *          rápidas y barra de envío tipo píldora.
 * =============================================================================
 */

"use client";

import { useEffect, useRef, useState } from "react";
import { Send, User } from "lucide-react";
import type { AgentRole, Participant, RoomPhase, RoomState } from "@/lib/types";
import { AGENT_META, formatShortTime } from "./agent-meta";
import { AgentDotSprite, OrganicScallopShape } from "./AgentDotSprite";

interface ChatPanelProps {
  room: RoomState;
  activeParticipant: Participant;
  busy: boolean;
  onSendMessage: (content: string) => Promise<void>;
}

const QUICK_PROMPTS = [
  "Máx $25 en Casco Viejo, algo chill o rooftop a las 8pm. Cero mariscos!",
  "Hasta $20 por San Francisco, cerveza o pizza casual a las 8pm.",
  "Puedo $30 en Casco Viejo, tapas con buena música después de las 8pm.",
];

/** Configuración visual del escenario superior según la fase activa de la sala. */
const STAGE_BY_PHASE: Record<
  RoomPhase,
  {
    role: AgentRole;
    headline: string;
    subtitle: string;
    gradientClass: string;
    scallopFill: string;
    barActiveColor: string;
    pillActiveBg: string;
  }
> = {
  POLLING: {
    role: "ENCUESTADOR",
    headline: "¿Qué vibra y presupuesto traen?",
    subtitle: "Escribe libre en el chat; yo estructuro preferencias y vetos.",
    gradientClass: "from-[#CFE4FF] via-[#E5F0FF] to-white",
    scallopFill: "#B3D4FF",
    barActiveColor: "#3E9CE6",
    pillActiveBg: "bg-[#BFE0FF]",
  },
  PLANNING: {
    role: "PLANIFICADOR",
    headline: "¿Cuál de estos lugares elegimos?",
    subtitle: "Ya filtré vetos duros y calculé el ranking ponderado (35/30/20/15).",
    gradientClass: "from-[#E1D2FF] via-[#EFE7FF] to-white",
    scallopFill: "#CEB8FF",
    barActiveColor: "#8F6BFF",
    pillActiveBg: "bg-[#DAC7FF]",
  },
  RESERVING: {
    role: "RESERVADOR",
    headline: "¡Confirmando la mesa del grupo!",
    subtitle: "Generando código PK y tu archivo .ics de calendario.",
    gradientClass: "from-[#FCE482] via-[#FDF0B8] to-white",
    scallopFill: "#F5D458",
    barActiveColor: "#D9A91C",
    pillActiveBg: "bg-[#FCE482]",
  },
  COLLECTING: {
    role: "COBRADOR",
    headline: "¿Quién ya pasó su parte?",
    subtitle: "Cada invitado tiene su QR; yo le recuerdo solo a los pendientes.",
    gradientClass: "from-[#C0ECD1] via-[#DEF6E7] to-white",
    scallopFill: "#9CE0B7",
    barActiveColor: "#3BC279",
    pillActiveBg: "bg-[#B8EBC9]",
  },
  DONE: {
    role: "SISTEMA",
    headline: "¿Se arma el parkin? ¡Ya quedó!",
    subtitle: "Mesa reservada, calendario listo y 100% de la cuenta saldada.",
    gradientClass: "from-[#F8CCE3] via-[#FCE4F1] to-white",
    scallopFill: "#F2AED2",
    barActiveColor: "#F26EA8",
    pillActiveBg: "bg-[#F8CCE3]",
  },
};

const STAGE_AGENTS: Array<{ role: AgentRole; label: string }> = [
  { role: "ENCUESTADOR", label: "Encuestador" },
  { role: "PLANIFICADOR", label: "Planificador" },
  { role: "RESERVADOR", label: "Reservador" },
  { role: "COBRADOR", label: "Cobrador" },
];

/** Alturas simétricas (en px) para el dial de barras verticales estilo wave. */
const TICK_HEIGHTS = [
  8, 10, 12, 14, 17, 20, 23, 27, 31, 36, 42, 36, 31, 27, 23, 20, 17, 14, 12, 10, 8,
];

/** Renderiza segmentos **en negrita** de forma segura sin dangerouslySetInnerHTML. */
function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-bold text-[#111318]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function ChatPanel({
  room,
  activeParticipant,
  busy,
  onSendMessage,
}: ChatPanelProps) {
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  const stage = STAGE_BY_PHASE[room.phase];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [room.messages.length]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || busy) return;
    setDraft("");
    await onSendMessage(clean);
  }

  return (
    <section className="flex h-[calc(100vh-146px)] min-h-[600px] flex-col overflow-hidden rounded-[28px] border border-[#111318]/10 bg-white">
      {/* =====================================================================
          1. ESCENARIO ATMOSFÉRICO DEL AGENTE ACTIVO (ESTILO REFERENCIA IMAGE8)
         ===================================================================== */}
      <div
        className={`relative flex flex-col items-center overflow-hidden border-b border-[#111318]/10 bg-gradient-to-b px-5 pb-4 pt-5 text-center transition-colors duration-500 ${stage.gradientClass}`}
      >
        {/* Etiqueta superior discreta con contador de mensajes */}
        <div className="mb-2 flex w-full items-center justify-between text-[11px] font-semibold text-[#111318]/65">
          <span className="rounded-full bg-white/80 px-3 py-1 text-[#111318]">
            Coordinación en vivo
          </span>
          <span className="rounded-full bg-white/80 px-3 py-1 font-mono text-[#111318]">
            {room.messages.length} msgs
          </span>
        </div>

        {/* Personaje pixel-art original protagonista sobre forma orgánica */}
        <div className="relative my-1 flex h-24 w-24 items-center justify-center">
          <OrganicScallopShape
            fill={stage.scallopFill}
            className="pointer-events-none absolute inset-0 h-full w-full opacity-90 animate-blob-drift"
          />
          <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-[22px] border border-[#111318]/10 bg-white/90">
            <AgentDotSprite role={stage.role} size={46} animate />
          </div>
        </div>

        {/* Titular editorial contrastado */}
        <h2 className="mt-1 font-[family-name:var(--font-display)] text-xl font-extrabold tracking-tight text-[#111318] sm:text-2xl">
          {stage.headline}
        </h2>
        <p className="mt-0.5 max-w-md text-xs font-medium text-[#111318]/65">
          {stage.subtitle}
        </p>

        {/* Dial de barras verticales (resalta las barras centrales con el color del agente) */}
        <div
          className="mt-3 flex h-11 items-end justify-center gap-1"
          aria-hidden="true"
        >
          {TICK_HEIGHTS.map((h, i) => {
            const distanceFromCenter = Math.abs(i - 10);
            const isCenter = distanceFromCenter === 0;
            const isNearCenter = distanceFromCenter <= 3;
            return (
              <span
                key={i}
                className={`w-[3px] rounded-full transition-all duration-300 ${
                  busy && isNearCenter ? "animate-pulse" : ""
                }`}
                style={{
                  height: `${h}px`,
                  backgroundColor: isCenter
                    ? stage.barActiveColor
                    : isNearCenter
                    ? `${stage.barActiveColor}88`
                    : "rgba(17, 19, 24, 0.12)",
                }}
              />
            );
          })}
        </div>

        {/* Selector horizontal en píldoras de los 4 agentes (resaltando al activo) */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {STAGE_AGENTS.map((ag) => {
            const isActive = stage.role === ag.role;
            return (
              <span
                key={ag.role}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition-all ${
                  isActive
                    ? `${stage.pillActiveBg} text-[#111318] ring-4 ring-white`
                    : "bg-white/70 text-[#111318]/45"
                }`}
              >
                <AgentDotSprite role={ag.role} size={16} />
                {ag.label}
              </span>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          2. HILO DE MENSAJES DEL CHAT GRUPAL
         ===================================================================== */}
      <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
        {room.messages.map((msg) => {
          const isAgent = msg.senderType === "AGENT";
          const isSelf = !isAgent && msg.senderId === activeParticipant.id;
          const role = msg.agentRole ?? "SISTEMA";
          const agentVisual = AGENT_META[role];

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isSelf ? "items-end" : "items-start"}`}
            >
              <div className="mb-1 flex items-center gap-2 text-[11px] text-[#111318]/65">
                {isAgent ? (
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#111318]">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#111318]/10 bg-[#F8F6F0]">
                      <AgentDotSprite role={role} size={18} />
                    </span>
                    {agentVisual.label}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#111318]">
                    <User className="h-3 w-3 text-[#111318]/50" />
                    {msg.senderName}
                  </span>
                )}
                <span className="font-mono text-[10px] text-[#111318]/45">
                  {formatShortTime(msg.timestamp)}
                </span>
              </div>

              <div
                className={`max-w-[88%] rounded-[22px] border px-4 py-2.5 text-sm leading-relaxed ${
                  isAgent
                    ? `${agentVisual.bubbleClass} text-[#111318]`
                    : isSelf
                    ? "border-[#111318] bg-[#111318] text-white"
                    : "border-[#111318]/10 bg-[#F8F6F0] text-[#111318]"
                }`}
              >
                {isSelf ? msg.content : renderFormattedText(msg.content)}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {/* Chips de respuesta rápida durante POLLING */}
      {room.phase === "POLLING" && (
        <div className="border-t border-[#111318]/10 bg-[#FAF8F4] px-5 py-2.5">
          <p className="mb-1.5 text-[11px] font-semibold text-[#111318]/65">
            Respuestas rápidas como{" "}
            <span className="text-[#111318]">{activeParticipant.name}</span>:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((q, idx) => (
              <button
                key={idx}
                type="button"
                disabled={busy}
                onClick={() => onSendMessage(q)}
                className="rounded-full border border-[#111318]/15 bg-white px-3 py-1 text-left text-[11px] font-medium text-[#111318] transition hover:bg-[#D5E6FF] disabled:opacity-40"
              >
                “{q.slice(0, 44)}…”
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Barra de envío */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-[#111318]/10 p-3.5"
      >
        <input
          type="text"
          value={draft}
          disabled={busy}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Escribe como ${activeParticipant.name} (ej. "máx $25, Casco, chill, no mariscos")...`}
          className="flex-1 rounded-full border border-[#111318]/15 bg-[#F8F6F0] px-4 py-2.5 text-sm text-[#111318] placeholder:text-[#111318]/45 focus:border-[#111318] focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || !draft.trim()}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#111318] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#262B36] disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
          Enviar
        </button>
      </form>
    </section>
  );
}
