/**
 * =============================================================================
 * TARJETA BENTO DE ALGORITMO PONDERADO — PERSONA 1 (FRONTEND)
 * =============================================================================
 * QUÉ HACE:
 *   Visualiza el ranking del Agente Planificador en pastel lavanda (#E7DCFF)
 *   con su personaje pixel-art, barras de los 4 criterios (35/30/20/15),
 *   descarte explícito por vetos duros y botones píldora de aprobación.
 * =============================================================================
 */

"use client";

import { Ban, CheckCircle2, MapPin, ShieldAlert, Star } from "lucide-react";
import { formatCompactPrice } from "@/lib/text";
import type { VenueScoreBreakdown } from "@/lib/types";
import { AgentDotSprite, OrganicBlobShape } from "./AgentDotSprite";

interface ScoreCardProps {
  rankedVenues: VenueScoreBreakdown[];
  selectedVenueId?: string;
  canApprove: boolean;
  isRetrying?: boolean;
  busy: boolean;
  currency: string;
  onApproveVenue: (venueId: string) => Promise<boolean | void>;
}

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
        <span className="font-medium text-[#111318]/75">
          {label} <span className="text-[#111318]/50">({weight})</span>
        </span>
        <span className="font-mono font-bold text-[#111318]">{value}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[#111318]/10">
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
  isRetrying = false,
  busy,
  currency,
  onApproveVenue,
}: ScoreCardProps) {
  const eligible = rankedVenues.filter((r) => r.disqualifiedBy.length === 0);
  const disqualified = rankedVenues.filter((r) => r.disqualifiedBy.length > 0);

  return (
    <div className="relative space-y-3 overflow-hidden rounded-[28px] border border-[#111318]/10 bg-[#E7DCFF] p-4">
      <OrganicBlobShape
        fill="#D5C3FF"
        className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 opacity-70"
      />

      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#111318]/10 bg-white">
            <AgentDotSprite role="PLANIFICADOR" size={28} />
          </div>
          <div>
            <h3 className="font-[family-name:var(--font-display)] text-sm font-bold text-[#111318]">
              Ranking Ponderado
            </h3>
            <p className="font-mono text-[10px] font-semibold text-[#111318]/65">
              35% $ · 30% Vibe · 20% Zona · 15% ★
            </p>
          </div>
        </div>
      </div>

      {/* Top 3 Elegibles */}
      <div className="relative z-10 space-y-2.5">
        {eligible.slice(0, 3).map((item, idx) => {
          const isSelected = selectedVenueId === item.venue.id;
          return (
            <div
              key={item.venue.id}
              className={`rounded-[22px] border p-3.5 transition ${
                isSelected
                  ? "border-[#111318] bg-[#CBEFD8]"
                  : "border-[#111318]/10 bg-white"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#111318] font-mono text-xs font-bold text-white">
                      {idx + 1}.
                    </span>
                    <h4 className="text-sm font-bold text-[#111318]">
                      {item.venue.name}
                    </h4>
                    <span className="rounded-full bg-[#F8F6F0] px-2 py-0.5 text-[10px] font-semibold text-[#111318]/70">
                      {item.venue.source === "google_places" ? "Places API" : "Catálogo"}
                    </span>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#111318]/65">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {item.venue.zone}
                    </span>
                    <span>·</span>
                    <span className="font-mono font-semibold text-[#111318]">
                      ~{formatCompactPrice(item.venue.avgPrice, currency)}
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-0.5 font-semibold text-[#111318]">
                      <Star className="h-3 w-3 fill-[#E6C245] text-[#111318]" />
                      {item.venue.rating}
                    </span>
                  </p>
                </div>

                <div className="text-right">
                  <div className="font-mono text-2xl font-extrabold leading-none text-[#111318]">
                    {item.totalScore}
                    <span className="text-xs font-medium text-[#111318]/50">/100</span>
                  </div>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
                <MetricBar
                  label="Presupuesto"
                  weight="35%"
                  value={item.budgetScore}
                  colorClass="bg-[#46C27E]"
                />
                <MetricBar
                  label="Vibe"
                  weight="30%"
                  value={item.vibeScore}
                  colorClass="bg-[#9E7BFF]"
                />
                <MetricBar
                  label="Zona"
                  weight="20%"
                  value={item.zoneScore}
                  colorClass="bg-[#4BA3E3]"
                />
                <MetricBar
                  label="Hora & ★"
                  weight="15%"
                  value={item.ratingScore}
                  colorClass="bg-[#E6C245]"
                />
              </div>

              {item.reasoning && (
                <p className="mt-2.5 text-xs leading-relaxed text-[#111318]/75">
                  {item.reasoning}
                </p>
              )}

              {canApprove && (!isRetrying || isSelected) && (
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onApproveVenue(item.venue.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition disabled:opacity-40 ${
                      idx === 0 || isSelected
                        ? "bg-[#111318] text-white hover:bg-[#262B36]"
                        : "border border-[#111318]/20 bg-[#F8F6F0] text-[#111318] hover:bg-[#EFECE4]"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {isRetrying ? "Reintentar reserva y cobro" : "Aprobar y reservar"}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Lugares descartados por vetos duros */}
      {disqualified.length > 0 && (
        <div className="relative z-10 rounded-[20px] border border-[#111318]/10 bg-[#FFD6DC] p-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#111318]">
            <ShieldAlert className="h-3.5 w-3.5" />
            Descartados automáticamente por vetos duros
          </div>
          <div className="space-y-1">
            {disqualified.map((d) => (
              <div
                key={d.venue.id}
                className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#111318]/80"
              >
                <span className="inline-flex items-center gap-1.5 line-through">
                  <Ban className="h-3 w-3" />
                  {d.venue.name} ({d.venue.zone})
                </span>
                <span className="rounded-full bg-white/80 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#111318]">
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
