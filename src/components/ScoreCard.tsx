/**
 * =============================================================================
 * TARJETA DE ALGORITMO PONDERADO — PERSONA 1 (FRONTEND)
 * =============================================================================
 * QUÉ HACE:
 *   Visualiza el ranking producido por el Agente Planificador (`scoring.ts` +
 *   Gemini):
 *     - Desglose de pesos: 35% Presupuesto, 30% Vibe, 20% Zona, 15% Rating/Hora.
 *     - Lugares descalificados por veto duro mostrados explícitamente para que
 *       el jurado compruebe que el filtro determinístico funciona.
 *     - Botón de aprobación en 1 clic ("Aprobar y Reservar") para lanzar al
 *       Agente Reservador.
 * =============================================================================
 */

"use client";

import { Ban, CheckCircle2, MapPin, ShieldAlert, Star, Trophy } from "lucide-react";
import type { VenueScoreBreakdown } from "@/lib/types";

interface ScoreCardProps {
  rankedVenues: VenueScoreBreakdown[];
  selectedVenueId?: string;
  canApprove: boolean;
  busy: boolean;
  currency: string;
  onApproveVenue: (venueId: string) => Promise<void>;
}

/** Barra individual de sub-score (0-100). */
function MetricBar({
  label,
  weight,
  value,
  colorClass,
}: {
  label: string;
  weight: string;
  value: number;
  colorClass: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-400">
          {label} <span className="text-slate-500">({weight})</span>
        </span>
        <span className="font-mono font-semibold text-slate-200">{value}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full transition-all duration-500 ${colorClass}`}
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
    </div>
  );
}

export function ScoreCard({
  rankedVenues,
  selectedVenueId,
  canApprove,
  busy,
  currency,
  onApproveVenue,
}: ScoreCardProps) {
  const eligible = rankedVenues.filter((r) => r.disqualifiedBy.length === 0);
  const disqualified = rankedVenues.filter((r) => r.disqualifiedBy.length > 0);

  return (
    <div className="space-y-3 rounded-2xl border border-violet-500/25 bg-[#141926] p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-violet-400" />
          <h3 className="font-[family-name:var(--font-display)] text-sm font-semibold text-white">
            Ranking Ponderado del Planificador
          </h3>
        </div>
        <span className="rounded-full bg-violet-500/15 px-2 py-0.5 font-mono text-[10px] text-violet-300">
          35% $ · 30% Vibe · 20% Zona · 15% ★
        </span>
      </div>

      {/* Top 3 Elegibles */}
      <div className="space-y-2.5">
        {eligible.slice(0, 3).map((item, idx) => {
          const isSelected = selectedVenueId === item.venue.id;
          return (
            <div
              key={item.venue.id}
              className={`rounded-xl border p-3 transition ${
                isSelected
                  ? "border-emerald-500/50 bg-emerald-500/10"
                  : idx === 0
                  ? "border-violet-400/40 bg-violet-500/10"
                  : "border-white/10 bg-[#0F131D]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-violet-500/25 font-mono text-xs font-bold text-violet-200">
                      #{idx + 1}
                    </span>
                    <h4 className="text-sm font-semibold text-white">
                      {item.venue.name}
                    </h4>
                    <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-slate-400">
                      {item.venue.source === "google_places" ? "Places API" : "Catálogo"}
                    </span>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {item.venue.zone}
                    </span>
                    <span>·</span>
                    <span>
                      ~${item.venue.avgPrice} {currency}/pers
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-0.5 text-amber-300">
                      <Star className="h-3 w-3 fill-amber-300" />
                      {item.venue.rating}
                    </span>
                  </p>
                </div>

                <div className="text-right">
                  <div className="font-mono text-xl font-bold text-white">
                    {item.totalScore}
                    <span className="text-xs font-normal text-slate-400">/100</span>
                  </div>
                </div>
              </div>

              {/* Barras de los 4 criterios */}
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
                <MetricBar
                  label="Presupuesto"
                  weight="35%"
                  value={item.budgetScore}
                  colorClass="bg-emerald-400"
                />
                <MetricBar
                  label="Vibe"
                  weight="30%"
                  value={item.vibeScore}
                  colorClass="bg-violet-400"
                />
                <MetricBar
                  label="Zona"
                  weight="20%"
                  value={item.zoneScore}
                  colorClass="bg-sky-400"
                />
                <MetricBar
                  label="Hora & Rating"
                  weight="15%"
                  value={item.ratingScore}
                  colorClass="bg-amber-400"
                />
              </div>

              {item.reasoning && (
                <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                  {item.reasoning}
                </p>
              )}

              {/* Acción de aprobación */}
              {canApprove && (
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onApproveVenue(item.venue.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
                      idx === 0
                        ? "bg-[#FF5A36] text-white hover:bg-[#FF6E4E]"
                        : "border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Aprobar y lanzar Reservador
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Lugares descartados por Vetos Duros */}
      {disqualified.length > 0 && (
        <div className="rounded-xl border border-rose-500/25 bg-rose-950/20 p-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-rose-300">
            <ShieldAlert className="h-3.5 w-3.5" />
            Descartados automáticamente por vetos duros
          </div>
          <div className="space-y-1">
            {disqualified.map((d) => (
              <div
                key={d.venue.id}
                className="flex flex-wrap items-center justify-between gap-2 text-xs text-rose-200/80"
              >
                <span className="inline-flex items-center gap-1.5 line-through opacity-80">
                  <Ban className="h-3 w-3 text-rose-400" />
                  {d.venue.name} ({d.venue.zone})
                </span>
                <span className="rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] text-rose-200">
                  {d.disqualifiedBy.join(" · ")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
