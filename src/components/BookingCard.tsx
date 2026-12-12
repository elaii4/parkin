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
