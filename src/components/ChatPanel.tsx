/**
 * =============================================================================
 * PANEL DE CHAT GRUPAL BENTO — PERSONA 1 (FRONTEND)
 * =============================================================================
 * QUÉ HACE:
 *   Conversación grupal en tarjeta Bento blanca (`rounded-[28px]`, cero sombras
 *   pesadas) donde cada agente aparece identificado con su personaje pixel-art
 *   (`AgentDotSprite`) y burbuja pastel de alto contraste.
 * =============================================================================
 */

"use client";

import { useEffect, useRef, useState } from "react";
import { Send, User } from "lucide-react";
import type { Participant, RoomState } from "@/lib/types";
import { AGENT_META, formatShortTime } from "./agent-meta";
import { AgentDotSprite } from "./AgentDotSprite";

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
    <section className="flex h-[calc(100vh-146px)] min-h-[540px] flex-col rounded-[28px] border border-[#111318]/10 bg-white">
      {/* Cabecera del chat */}
      <div className="flex items-center justify-between border-b border-[#111318]/10 px-5 py-3.5">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-base font-bold text-[#111318]">
            Chat del Grupo
          </h2>
          <p className="text-xs text-[#111318]/60">
            Los 4 agentes coordinan aquí sin que nadie persiga a los demás
          </p>
        </div>
        <span className="rounded-full bg-[#F8F6F0] px-3 py-1 font-mono text-[11px] font-semibold text-[#111318]">
          {room.messages.length} msgs
        </span>
      </div>

      {/* Lista de mensajes */}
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
