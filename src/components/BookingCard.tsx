/**
 * =============================================================================
 * TARJETA DE RESERVA CONFIRMADA (.ICS) — PERSONA 1 (FRONTEND)
 * =============================================================================
 * QUÉ HACE:
 *   Muestra la confirmación generada por el Agente Reservador (código PK-XXXX,
 *   lugar, dirección, fecha/hora y cantidad de personas) y permite descargar
 *   directamente el archivo de calendario `.ics` (RFC 5545).
 * =============================================================================
 */

"use client";

import { CalendarCheck, Download, MapPin, Users } from "lucide-react";
import type { BookingConfirmation } from "@/lib/types";

interface BookingCardProps {
  booking: BookingConfirmation;
}

export function BookingCard({ booking }: BookingCardProps) {
  /** Crea un Blob RFC 5545 y dispara la descarga local del evento de calendario. */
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
    <div className="rounded-2xl border border-amber-500/30 bg-[#151A26] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CalendarCheck className="h-4 w-4 text-amber-400" />
            <h3 className="font-[family-name:var(--font-display)] text-sm font-semibold text-white">
              Reserva Confirmada
            </h3>
          </div>
          <p className="mt-1 text-base font-bold text-amber-200">
            {booking.venueName}
          </p>
        </div>

        <span className="rounded-lg border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-amber-200">
          {booking.confirmationCode}
        </span>
      </div>

      <div className="mt-3 space-y-1.5 text-xs text-slate-300">
        <p className="flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-slate-400" />
          {booking.address}
        </p>
        <p className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-slate-400" />
            Mesa para {booking.partySize} personas
          </span>
          <span className="text-slate-500">·</span>
          <span className="font-mono text-slate-200">{booking.dateTime}</span>
        </p>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
        <span className="text-[11px] text-slate-400">
          Proveedor:{" "}
          <span className="font-mono text-slate-300">
            {booking.provider === "external" ? "API Externa" : "BookingProvider (Simulado)"}
          </span>
        </span>
        <button
          type="button"
          onClick={handleDownloadIcs}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/30"
        >
          <Download className="h-3.5 w-3.5" />
          Descargar .ics
        </button>
      </div>
    </div>
  );
}
