/**
 * =============================================================================
 * TARJETA BENTO DE RESERVA CONFIRMADA (.ICS) — PERSONA 1 (FRONTEND)
 * =============================================================================
 * Tarjeta pastel amarillo mantequilla (#FCE895) con personaje pixel-art del
 * Reservador, código PK-XXXX de alto contraste y botón píldora para `.ics`.
 * =============================================================================
 */

"use client";

import { Download, MapPin, Users } from "lucide-react";
import type { BookingConfirmation } from "@/lib/types";
import { AgentDotSprite, OrganicScallopShape } from "./AgentDotSprite";

interface BookingCardProps {
  booking: BookingConfirmation;
}

export function BookingCard({ booking }: BookingCardProps) {
  function handleDownloadIcs() {
    const blob = new Blob([booking.icsContent], {
      type: "text/calendar;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `parkin-${booking.confirmationCode.toLowerCase()}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="relative overflow-hidden rounded-[28px] border border-[#111318]/10 bg-[#FCE895] p-4">
      <OrganicScallopShape
        fill="#F4D55D"
        className="pointer-events-none absolute -bottom-8 -right-8 h-28 w-28 opacity-80"
      />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#111318]/10 bg-white">
            <AgentDotSprite role="RESERVADOR" size={28} />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#111318]/65">
              Reserva Confirmada
            </p>
            <h3 className="font-[family-name:var(--font-display)] text-base font-extrabold text-[#111318]">
              {booking.venueName}
            </h3>
          </div>
        </div>

        <span className="rounded-full bg-[#111318] px-3 py-1 font-mono text-xs font-bold tracking-wider text-[#FCE895]">
          {booking.confirmationCode}
        </span>
      </div>

      <div className="relative z-10 mt-3 space-y-1.5 rounded-[18px] bg-white/80 p-3 text-xs text-[#111318]">
        <p className="flex items-center gap-1.5 font-medium">
          <MapPin className="h-3.5 w-3.5 text-[#111318]/60" />
          {booking.address}
        </p>
        <p className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Users className="h-3.5 w-3.5 text-[#111318]/60" />
            Mesa para {booking.partySize} personas
          </span>
          <span className="text-[#111318]/35">·</span>
          <span className="font-mono font-bold">{booking.dateTime}</span>
        </p>
      </div>

      {/* Mini mapa Bento estilizado de la ubicación confirmada */}
      <div className="relative z-10 mt-3 overflow-hidden rounded-[20px] border border-[#111318]/12 bg-[#F4F1E8]">
        <svg
          viewBox="0 0 360 120"
          className="h-28 w-full"
          role="img"
          aria-label={`Mini mapa de ubicación: ${booking.venueName}`}
        >
          {/* Agua / bahía sutil */}
          <path
            d="M270 0 L360 0 L360 120 L250 120 Q285 70 270 0 Z"
            fill="#CFE6FA"
          />
          {/* Bloques urbanos */}
          <rect x="18" y="14" width="66" height="34" rx="8" fill="#E9E4D8" />
          <rect x="98" y="14" width="76" height="34" rx="8" fill="#E9E4D8" />
          <rect x="188" y="14" width="64" height="34" rx="8" fill="#E9E4D8" />
          <rect x="18" y="64" width="84" height="40" rx="8" fill="#E9E4D8" />
          <rect x="116" y="64" width="68" height="40" rx="8" fill="#CBEFD8" />
          <rect x="198" y="64" width="54" height="40" rx="8" fill="#E9E4D8" />
          {/* Avenidas principales */}
          <path
            d="M0 56 L280 56 M91 0 L91 120 M181 0 L181 120"
            stroke="#FFFFFF"
            strokeWidth="6"
            strokeLinecap="round"
          />
          {/* Ruta punteada hacia el lugar */}
          <path
            d="M42 96 Q92 96 92 56 T181 56 L181 44"
            fill="none"
            stroke="#111318"
            strokeWidth="2.5"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />
          {/* Halo del pin */}
          <circle cx="181" cy="42" r="14" fill="#FF6B57" fillOpacity="0.22" />
          <circle cx="181" cy="42" r="6.5" fill="#111318" />
          <circle cx="181" cy="42" r="2.8" fill="#FCE895" />
        </svg>

        <div className="pointer-events-none absolute left-3 top-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#111318]/15 bg-white/95 px-2.5 py-1 text-[10px] font-bold text-[#111318]">
          <MapPin className="h-3 w-3 text-[#FF6B57]" />
          {booking.venueName}
        </div>
        <span className="pointer-events-none absolute bottom-2 right-2.5 rounded-full bg-[#111318] px-2.5 py-0.5 font-mono text-[9.5px] font-bold text-[#FCE895]">
          8 min · Casco Viejo
        </span>
      </div>

      <div className="relative z-10 mt-3 flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-medium text-[#111318]/65">
          {booking.provider === "external" ? "API Externa" : "BookingProvider"}
        </span>
        <button
          type="button"
          onClick={handleDownloadIcs}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#111318] px-4 py-1.5 text-xs font-bold text-white transition hover:bg-[#262B36]"
        >
          <Download className="h-3.5 w-3.5" />
          Descargar .ics
        </button>
      </div>
    </div>
  );
}
