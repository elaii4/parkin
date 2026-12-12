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
import { normalizeText } from "@/lib/text";
import type { AgentRole, Participant, RoomPhase, RoomState } from "@/lib/types";
import { AGENT_META, formatShortTime } from "./agent-meta";
import { AgentDotSprite, OrganicScallopShape } from "./AgentDotSprite";

interface ChatPanelProps {
  room: RoomState;
  activeParticipant: Participant;
  busy: boolean;
  onSendMessage: (content: string) => Promise<void>;
}

function getQuickPrompts(city: string): string[] {
  const norm = normalizeText(city);
  if (
    norm.includes("cdmx") ||
    norm.includes("mexico") ||
    norm === "df" ||
    norm.includes("distrito federal")
  ) {
    return [
      "Máx $28 en Roma Norte, algo chill o rooftop a las 8pm. Cero mariscos!",
      "Hasta $20 por Roma Norte o Condesa, pizza o cerveza casual a las 8pm.",
      "Puedo $25 en Condesa, cocteles con buena música después de las 8pm.",
    ];
  }
  if (norm.includes("panam") || norm === "pty") {
    return [
      "Máx $25 en Casco Viejo, algo chill o rooftop a las 8pm. Cero mariscos!",
      "Hasta $20 por San Francisco, cerveza o pizza casual a las 8pm.",
      "Puedo $30 en Casco Viejo, tapas con buena música después de las 8pm.",
    ];
  }
  return [
    "Máx $25, algo chill o rooftop a las 8pm. Cero mariscos!",
    "Hasta $20, cerveza o pizza casual para grupos a las 8pm.",
    "Puedo $30, tapas o cocteles con buena música después de las 8pm.",
  ];
}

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

/**
 * Limpia sintaxis Markdown (**, __, `, #) y normaliza listas de opciones
 * para que las cápsulas se lean como conversación natural y las opciones
 * aparezcan siempre en líneas numeradas limpias (1. ..., 2. ..., 3. ...).
 */
function cleanNaturalText(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#+\s+/gm, "")
    .replace(/(?:^|\s)#(\d+)\b[:.)-]?\s*/g, "\n$1. ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function ChatPanel({
  room,
  activeParticipant,
  busy,
  onSendMessage,
}: ChatPanelProps) {
  const [draft, setDraft] = useState("");
  const scrollListRef = useRef<HTMLDivElement | null>(null);

  const stage = STAGE_BY_PHASE[room.phase];
  const quickPrompts = getQuickPrompts(room.city);

  useEffect(() => {
    const el = scrollListRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [room.messages.length]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || busy) return;
    setDraft("");
    await onSendMessage(clean);
  }

  return (
    <section className="flex h-[64vh] min-h-[500px] flex-col overflow-hidden rounded-[28px] border border-[#111318]/10 bg-white lg:h-[calc(100vh-176px)] lg:min-h-[580px]">
      {/* =====================================================================
          1. ESCENARIO ATMOSFÉRICO DEL AGENTE ACTIVO (ESTILO REFERENCIA IMAGE8)
         ===================================================================== */}
      <div
        className={`relative flex flex-col items-center overflow-hidden bg-gradient-to-b px-5 pb-3 pt-5 text-center transition-colors duration-500 ${stage.gradientClass}`}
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

        {/* Selector horizontal en píldoras de los 4 agentes (resaltando al activo) */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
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
          2. HILO DE MENSAJES DEL CHAT GRUPAL (TRANSICIÓN DIFUMINADA SIN LÍNEA)
         ===================================================================== */}
      <div className="relative flex-1 min-h-0">
        {/* Difuminado superior para fundir el escenario con los mensajes al hacer scroll */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-8 bg-gradient-to-b from-white via-white/80 to-transparent"
          aria-hidden="true"
        />
        <div
          ref={scrollListRef}
          className="h-full space-y-4 overflow-y-auto px-5 pb-4 pt-6"
        >
          {room.messages.map((msg) => {
            const isAgent = msg.senderType === "AGENT";
            const isSelf = !isAgent && msg.senderId === activeParticipant.id;
            const role = msg.agentRole ?? "SISTEMA";
            const agentVisual = AGENT_META[role];

            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2.5 ${
                  isSelf ? "justify-end" : "justify-start"
                }`}
              >
                {/* Avatar lateral solo para mensajes de agentes o de otros invitados */}
                {!isSelf && (
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-[#111318]/10 ${
                      isAgent ? agentVisual.bubbleClass : "bg-[#F8F6F0]"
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
                      {isAgent ? agentVisual.label : msg.senderName}
                    </span>
                    <span className="font-mono text-[10px] text-[#111318]/45">
                      {formatShortTime(msg.timestamp)}
                    </span>
                  </div>

                  <div
                    className={`whitespace-pre-line border px-4 py-3 text-[13.5px] leading-relaxed ${
                      isAgent
                        ? `${agentVisual.bubbleClass} rounded-[22px] rounded-bl-[6px] text-[#111318]`
                        : isSelf
                        ? "rounded-[22px] rounded-br-[6px] border-[#111318] bg-[#111318] text-white"
                        : "rounded-[22px] rounded-bl-[6px] border-[#111318]/10 bg-[#F8F6F0] text-[#111318]"
                    }`}
                  >
                    {cleanNaturalText(msg.content)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chips de respuesta rápida durante POLLING */}
      {room.phase === "POLLING" && (
        <div className="border-t border-[#111318]/10 bg-[#FAF8F4] px-5 py-2.5">
          <p className="mb-1.5 text-[11px] font-semibold text-[#111318]/65">
            Respuestas rápidas como{" "}
            <span className="text-[#111318]">{activeParticipant.name}</span>:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {quickPrompts.map((q, idx) => (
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
          placeholder={
            room.phase === "POLLING"
              ? `Escribe como ${activeParticipant.name} (ej. presupuesto, zona, vibe o vetos)...`
              : `Mensaje al grupo como ${activeParticipant.name} (encuesta cerrada — acciones en el panel derecho)...`
          }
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
