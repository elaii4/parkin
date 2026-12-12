/**
 * =============================================================================
 * PANEL BENTO EN VIVO DE LOS 4 AGENTES — PERSONA 1 (FRONTEND)
 * =============================================================================
 * QUÉ HACE:
 *   Columna derecha modular en tarjetas Bento (`rounded-[28px]`, cero sombras):
 *     1. Banner de celebración orgánica al completar el ciclo (`DONE`).
 *     2. Stepper de fases con los personajes pixel-art (`AgentDotSprite`).
 *     3. Tarjetas contextuales: PaymentCard, BookingCard, ScoreCard.
 *     4. Matriz en vivo de preferencias/vetos capturados por el Encuestador.
 *     5. Feed cronológico de eventos/handoffs de los agentes.
 * =============================================================================
 */

"use client";

import { Activity, CheckCircle2, Clock, ShieldAlert } from "lucide-react";
import { formatCompactPrice } from "@/lib/text";
import type { RoomActionPayload, RoomState } from "@/lib/types";
import {
  AGENT_META,
  PHASE_STEPS,
  formatShortTime,
  getPhaseIndex,
} from "./agent-meta";
import { AgentDotSprite, OrganicScallopShape } from "./AgentDotSprite";
import { ScoreCard } from "./ScoreCard";
import { BookingCard } from "./BookingCard";
import { PaymentCard } from "./PaymentCard";

interface AgentPanelProps {
  room: RoomState;
  busy: boolean;
  onAction: (action: RoomActionPayload) => Promise<boolean>;
}

export function AgentPanel({ room, busy, onAction }: AgentPanelProps) {
  const currentPhaseIdx = getPhaseIndex(room.phase);
  const activeAgentMeta =
    AGENT_META[PHASE_STEPS[currentPhaseIdx]?.agent ?? "SISTEMA"];
  const respondedCount = room.participants.filter(
    (p) => p.preferences.responded
  ).length;
  const quorumPct = Math.round(
    (respondedCount / Math.max(1, room.participants.length)) * 100
  );

  const isDescendingLogs =
    room.agentLogs.length > 1 &&
    room.agentLogs[0].timestamp >
      room.agentLogs[room.agentLogs.length - 1].timestamp;
  const recentLogs = isDescendingLogs
    ? room.agentLogs.slice(0, 12)
    : room.agentLogs.slice(-12).reverse();

  return (
    <aside className="space-y-3.5 lg:max-h-[calc(100vh-176px)] lg:overflow-y-auto lg:pr-1">
      {/* 1. Banner de celebración orgánica cuando el ciclo cierra al 100% */}
      {room.phase === "DONE" && (
        <div className="relative flex items-center gap-3 overflow-hidden rounded-[28px] border border-[#111318]/10 bg-[#FAD8EA] p-4">
          <OrganicScallopShape
            fill="#F4B6D7"
            className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 opacity-90"
          />
          <div className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#111318]/10 bg-white">
            <AgentDotSprite role="SISTEMA" size={32} />
          </div>
          <div className="relative z-10">
            <p className="font-[family-name:var(--font-display)] text-base font-extrabold text-[#111318]">
              ¿Se arma el parkin? ¡Ya quedó!
            </p>
            <p className="text-xs text-[#111318]/75">
              Preferencias consolidadas, ganador ponderado, mesa reservada y
              100% saldado.
            </p>
          </div>
        </div>
      )}

      {/* 2. Stepper de la Máquina de Estados con personajes pixel-art */}
      <div className="rounded-[28px] border border-[#111318]/10 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-[family-name:var(--font-display)] text-sm font-bold text-[#111318]">
            Orquestación Multi-Agente
          </h2>
          <span className="rounded-full bg-[#F8F6F0] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#111318]">
            Quórum {quorumPct}%
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {PHASE_STEPS.map((step, idx) => {
            const isCompleted = idx < currentPhaseIdx || room.phase === "DONE";
            const isActive = idx === currentPhaseIdx && room.phase !== "DONE";
            const meta = AGENT_META[step.agent];
            return (
              <div
                key={step.phase}
                className={`flex flex-col items-center gap-1 rounded-2xl border px-1.5 py-2 text-center transition ${
                  isCompleted
                    ? "border-[#111318]/15 bg-[#CBEFD8] text-[#111318]"
                    : isActive
                    ? `border-[#111318] ${meta.cardBgClass} text-[#111318]`
                    : "border-[#111318]/10 bg-[#F8F6F0] text-[#111318]/45"
                }`}
              >
                <AgentDotSprite role={step.agent} size={22} />
                <span className="text-[10px] font-bold leading-tight">
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Tarjetas dinámicas según la fase actual */}
      {room.paymentPlan && (
        <PaymentCard
          paymentPlan={room.paymentPlan}
          roomPhase={room.phase}
          busy={busy}
          onAction={onAction}
        />
      )}

      {room.booking && <BookingCard booking={room.booking} />}

      {room.rankedVenues.length > 0 && (
        <ScoreCard
          rankedVenues={room.rankedVenues}
          selectedVenueId={room.selectedVenueId}
          canApprove={room.phase === "PLANNING" || room.phase === "RESERVING"}
          isRetrying={room.phase === "RESERVING"}
          busy={busy}
          currency={room.currency}
          onApproveVenue={(venueId) => onAction({ type: "CONFIRM_VENUE", venueId })}
        />
      )}

      {/* 4. Matriz en vivo de Preferencias y Vetos (Encuestador) */}
      <div className="rounded-[28px] border border-[#111318]/10 bg-[#D5E6FF] p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl border border-[#111318]/10 bg-white">
              <AgentDotSprite role="ENCUESTADOR" size={24} />
            </div>
            <h3 className="font-[family-name:var(--font-display)] text-sm font-bold text-[#111318]">
              Preferencias capturadas
            </h3>
          </div>
          <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#111318]">
            {respondedCount}/{room.participants.length} listos
          </span>
        </div>

        <div className="space-y-2">
          {room.participants.map((p) => (
            <div
              key={p.id}
              className="rounded-[18px] border border-[#111318]/10 bg-white px-3.5 py-2.5 text-xs"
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
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#CBEFD8] px-2 py-0.5 text-[10px] font-bold text-[#111318]">
                    <CheckCircle2 className="h-3 w-3" />
                    Capturado
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FCE895] px-2 py-0.5 text-[10px] font-bold text-[#111318]">
                    <Clock className="h-3 w-3" />
                    Pendiente{p.nudgeCount > 0 ? ` (${p.nudgeCount})` : ""}
                  </span>
                )}
              </div>

              {p.preferences.responded && (
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  {typeof p.preferences.budgetMax === "number" && p.preferences.budgetMax > 0 && (
                    <span className="rounded-full bg-[#CBEFD8] px-2.5 py-0.5 font-mono text-[#111318]">
                      ≤ {formatCompactPrice(p.preferences.budgetMax, room.currency)}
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

      {/* 5. Feed de trazabilidad en vivo con indicador y parpadeo en acción activa */}
      <div className="rounded-[28px] border border-[#111318]/10 bg-white p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#111318]" />
            <h3 className="font-[family-name:var(--font-display)] text-sm font-bold text-[#111318]">
              Actividad en vivo
            </h3>
          </div>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#111318]"
            style={{ backgroundColor: activeAgentMeta.pulseBgHex }}
          >
            <span className="relative flex h-2 w-2">
              <span
                className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                style={{ backgroundColor: activeAgentMeta.accentHex }}
              />
              <span
                className="relative inline-flex h-2 w-2 rounded-full"
                style={{ backgroundColor: activeAgentMeta.accentHex }}
              />
            </span>
            {busy ? "Procesando" : "En vivo"}
          </span>
        </div>

        <div className="space-y-2">
          {busy && (
            <div
              className="flex items-center gap-2.5 rounded-[18px] border p-2.5 text-xs animate-pulse"
              style={{
                backgroundColor: activeAgentMeta.pulseBgHex,
                borderColor: activeAgentMeta.accentHex,
              }}
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: activeAgentMeta.accentHex }}
              />
              <span className="font-bold text-[#111318]">
                {activeAgentMeta.label} ejecutando acción...
              </span>
            </div>
          )}

          {recentLogs.map((evt, idx) => {
            const isLatest = idx === 0 && room.phase !== "DONE";
            const evtMeta = AGENT_META[evt.agent];
            return (
              <div
                key={evt.id}
                style={
                  isLatest
                    ? ({
                        "--live-pulse-bg": evtMeta.pulseBgHex,
                        "--live-pulse-accent": evtMeta.accentHex,
                      } as React.CSSProperties)
                    : undefined
                }
                className={`flex items-start gap-2.5 rounded-[18px] border p-2.5 text-xs transition-colors ${
                  isLatest
                    ? "animate-live-event bg-white"
                    : "border-[#111318]/10 bg-[#F8F6F0]"
                }`}
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-[#111318]/10 bg-white">
                  <AgentDotSprite role={evt.agent} size={18} animate={isLatest} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-bold text-[#111318]">
                      {isLatest && (
                        <span className="relative flex h-2 w-2 shrink-0">
                          <span
                            className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-80"
                            style={{ backgroundColor: evtMeta.accentHex }}
                          />
                          <span
                            className="relative inline-flex h-2 w-2 rounded-full"
                            style={{ backgroundColor: evtMeta.accentHex }}
                          />
                        </span>
                      )}
                      {evt.title}
                    </span>
                    <span className="font-mono text-[10px] text-[#111318]/50">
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
  );
}
