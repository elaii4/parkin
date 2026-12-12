/**
 * =============================================================================
 * PANEL DE CHAT GRUPAL — PERSONA 1 (FRONTEND)
 * =============================================================================
 * QUÉ HACE:
 *   Renderiza la conversación grupal donde conviven los mensajes de los
 *   participantes y las intervenciones de los 4 agentes autónomos.
 *
 * DETALLES CLAVE DE UX:
 *   - Burbujas diferenciadas por color/badge según `agentRole`.
 *   - Chips de respuesta rápida durante `POLLING` para que el jurado o el equipo
 *     pruebe mensajes con preferencias + vetos en 1 clic sin teclear todo.
 *   - Auto-scroll suave al llegar nuevos mensajes (polling o envío propio).
 * =============================================================================
 */

"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, Send, User } from "lucide-react";
import type { Participant, RoomState } from "@/lib/types";
import { AGENT_META, formatShortTime } from "./agent-meta";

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
        <strong key={idx} className="font-semibold text-white">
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

  // Mantiene el scroll al último mensaje cuando crece la conversación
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
    <section className="flex h-[calc(100vh-88px)] min-h-[540px] flex-col rounded-2xl border border-white/10 bg-[#111622] shadow-xl">
      {/* Cabecera del chat */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-sm font-semibold text-white">
            Chat del Grupo
          </h2>
          <p className="text-xs text-slate-400">
            Los 4 agentes leen y coordinan aquí sin que nadie persiga a los demás
          </p>
        </div>
        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[11px] text-slate-300">
          {room.messages.length} msgs
        </span>
      </div>

      {/* Lista de mensajes */}
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {room.messages.map((msg) => {
          const isAgent = msg.senderType === "AGENT";
          const isSelf = !isAgent && msg.senderId === activeParticipant.id;
          const agentVisual = msg.agentRole
            ? AGENT_META[msg.agentRole]
            : AGENT_META.SISTEMA;

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${
                isSelf ? "items-end" : "items-start"
              }`}
            >
              <div className="mb-1 flex items-center gap-2 text-[11px] text-slate-400">
                {isAgent ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold ${agentVisual.badgeClass}`}
                  >
                    <Bot className="h-3 w-3" />
                    {agentVisual.label}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-medium text-slate-300">
                    <User className="h-3 w-3 text-slate-500" />
                    {msg.senderName}
                  </span>
                )}
                <span className="font-mono text-[10px] text-slate-500">
                  {formatShortTime(msg.timestamp)}
                </span>
              </div>

              <div
                className={`max-w-[88%] rounded-2xl border px-3.5 py-2.5 text-sm leading-relaxed ${
                  isAgent
                    ? `${agentVisual.bubbleClass} text-slate-100`
                    : isSelf
                    ? "border-[#FF5A36]/40 bg-[#FF5A36]/15 text-white"
                    : "border-white/10 bg-[#181F2E] text-slate-200"
                }`}
              >
                {renderFormattedText(msg.content)}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {/* Sugerencias rápidas durante POLLING para agilizar pruebas y demo */}
      {room.phase === "POLLING" && (
        <div className="border-t border-white/5 bg-[#0E131D] px-4 py-2">
          <p className="mb-1.5 text-[11px] font-medium text-slate-400">
            Respuestas rápidas como <span className="text-white">{activeParticipant.name}</span>:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((q, idx) => (
              <button
                key={idx}
                type="button"
                disabled={busy}
                onClick={() => onSendMessage(q)}
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-left text-[11px] text-slate-300 transition hover:border-sky-400/40 hover:bg-sky-500/10 hover:text-white disabled:opacity-40"
              >
                “{q.slice(0, 48)}…”
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input de envío */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-white/10 p-3"
      >
        <input
          type="text"
          value={draft}
          disabled={busy}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Escribe como ${activeParticipant.name} (ej. "máx $25, Casco, chill, no mariscos")...`}
          className="flex-1 rounded-xl border border-white/10 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#FF5A36]/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || !draft.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A36] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#FF6E4E] disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
          Enviar
        </button>
      </form>
    </section>
  );
}
