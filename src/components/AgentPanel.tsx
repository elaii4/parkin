/**
 * =============================================================================
 * PANEL EN VIVO DE LOS 4 AGENTES — PERSONA 1 (FRONTEND)
 * =============================================================================
 * QUÉ HACE:
 *   Es el "cerebro visible" para el jurado en la columna derecha:
 *     1. Stepper de fases (POLLING -> PLANNING -> RESERVING -> COLLECTING -> DONE).
 *     2. Tabla estructurada de preferencias y vetos extraídos por el Encuestador.
 *     3. Tarjetas contextuales según la fase: ScoreCard, BookingCard, PaymentCard.
 *     4. Feed cronológico de eventos/handoffs (`room.agentLogs`).
 * =============================================================================
 */

"use client";

import { Activity, CheckCircle2, Clock, PartyPopper, ShieldAlert } from "lucide-react";
import type { RoomActionPayload, RoomState } from "@/lib/types";
import {
  AGENT_META,
  PHASE_STEPS,
  formatShortTime,
  getPhaseIndex,
} from "./agent-meta";
import { ScoreCard } from "./ScoreCard";
import { BookingCard } from "./BookingCard";
import { PaymentCard } from "./PaymentCard";

interface AgentPanelProps {
  room: RoomState;
  busy: boolean;
  onAction: (action: RoomActionPayload) => Promise<void>;
}

export function AgentPanel({ room, busy, onAction }: AgentPanelProps) {
  const currentPhaseIdx = getPhaseIndex(room.phase);
  const respondedCount = room.participants.filter((p) => p.preferences.responded).length;
  const quorumPct = Math.round(
    (respondedCount / Math.max(1, room.participants.length)) * 100
  );

  return (
    <aside className="flex h-[calc(100vh-88px)] min-h-[540px] flex-col gap-3 overflow-y-auto pr-1">
      {/* 1. Banner de celebración cuando el ciclo cierra al 100% */}
      {room.phase === "DONE" && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-400/40 bg-gradient-to-r from-emerald-500/20 via-emerald-500/10 to-transparent p-4">
          <PartyPopper className="h-6 w-6 shrink-0 text-emerald-300" />
          <div>
            <p className="font-[family-name:var(--font-display)] text-base font-bold text-white">
              ¿Se arma el parkin? ¡Ya quedó!
            </p>
            <p className="text-xs text-emerald-200/80">
              Preferencias consolidadas, lugar elegido por algoritmo ponderado,
              mesa reservada y 100% de la cuenta saldada.
            </p>
          </div>
        </div>
      )}

      {/* 2. Stepper de la Máquina de Estados */}
      <div className="rounded-2xl border border-white/10 bg-[#111622] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-[family-name:var(--font-display)] text-sm font-semibold text-white">
            Orquestación Multi-Agente
          </h2>
          <span className="font-mono text-[11px] text-slate-400">
            Quórum: {quorumPct}% / {Math.round(room.quorumThreshold * 100)}%
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {PHASE_STEPS.map((step, idx) => {
            const isCompleted = idx < currentPhaseIdx || room.phase === "DONE";
            const isActive = idx === currentPhaseIdx && room.phase !== "DONE";
            return (
              <div
                key={step.phase}
                className={`rounded-xl border px-2 py-2 text-center transition ${
                  isCompleted
                    ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                    : isActive
                    ? "border-[#FF5A36]/60 bg-[#FF5A36]/15 text-white shadow-sm"
                    : "border-white/5 bg-[#0C1018] text-slate-500"
                }`}
              >
                <div className="text-[10px] font-semibold leading-tight">
                  {step.label}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Tarjetas dinámicas según el avance de los agentes */}
      {room.paymentPlan && (
        <PaymentCard
          paymentPlan={room.paymentPlan}
          busy={busy}
          onAction={onAction}
        />
      )}

      {room.booking && <BookingCard booking={room.booking} />}

      {room.rankedVenues.length > 0 && (
        <ScoreCard
          rankedVenues={room.rankedVenues}
          selectedVenueId={room.selectedVenueId}
          canApprove={room.phase === "PLANNING"}
          busy={busy}
          currency={room.currency}
          onApproveVenue={(venueId) => onAction({ type: "CONFIRM_VENUE", venueId })}
        />
      )}

      {/* 4. Matriz en vivo de Preferencias y Vetos extraídos por el Encuestador */}
      <div className="rounded-2xl border border-white/10 bg-[#111622] p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="font-[family-name:var(--font-display)] text-xs font-semibold uppercase tracking-wider text-slate-300">
            Preferencias capturadas (Encuestador)
          </h3>
          <span className="font-mono text-[11px] text-sky-300">
            {respondedCount}/{room.participants.length} listos
          </span>
        </div>

        <div className="space-y-2">
          {room.participants.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-white/5 bg-[#0D111A] px-3 py-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-white">
                  {p.name}{" "}
                  {p.isOrganizer && (
                    <span className="ml-1 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-normal text-slate-300">
                      Org
                    </span>
                  )}
                </span>
                {p.preferences.responded ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    Capturado
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] text-amber-300">
                    <Clock className="h-3 w-3" />
                    Pendiente{p.nudgeCount > 0 ? ` (${p.nudgeCount} nudge)` : ""}
                  </span>
                )}
              </div>

              {p.preferences.responded && (
                <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
                  {p.preferences.budgetMax && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-emerald-200">
                      ≤ ${p.preferences.budgetMax}
                    </span>
                  )}
                  {p.preferences.zones.map((z) => (
                    <span
                      key={z}
                      className="rounded bg-sky-500/15 px-1.5 py-0.5 text-sky-200"
                    >
                      {z}
                    </span>
                  ))}
                  {p.preferences.vibes.map((v) => (
                    <span
                      key={v}
                      className="rounded bg-violet-500/15 px-1.5 py-0.5 text-violet-200"
                    >
                      {v}
                    </span>
                  ))}
                  {p.preferences.vetoes.map((veto) => (
                    <span
                      key={veto}
                      className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 font-medium text-rose-200"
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

      {/* 5. Log de trazabilidad en tiempo real de los 4 agentes */}
      <div className="rounded-2xl border border-white/10 bg-[#111622] p-4">
        <div className="mb-2.5 flex items-center gap-2">
          <Activity className="h-4 w-4 text-[#FF7A5C]" />
          <h3 className="font-[family-name:var(--font-display)] text-xs font-semibold uppercase tracking-wider text-slate-300">
            Actividad en vivo de los agentes
          </h3>
        </div>

        <div className="space-y-2">
          {room.agentLogs.slice(0, 12).map((evt) => {
            const meta = AGENT_META[evt.agent];
            return (
              <div
                key={evt.id}
                className="flex items-start gap-2.5 rounded-xl border border-white/5 bg-[#0D111A] p-2.5 text-xs"
              >
                <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${meta.dotClass}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{evt.title}</span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {formatShortTime(evt.timestamp)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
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
