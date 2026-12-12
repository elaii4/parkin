/**
 * =============================================================================
 * BARRA DE DEMO Y CONTROL DE PARTICIPANTES — PERSONA 1 (FRONTEND)
 * =============================================================================
 * QUÉ HACE:
 *   1. Muestra el título del Parkin, ciudad y estado de conexión (API Real vs Demo).
 *   2. Permite copiar el link compartible (`/r/[roomId]`) sin login.
 *   3. Permite cambiar instantáneamente de identidad (Organizador / Invitados)
 *      para demostrar la conversación multi-usuario desde una sola pantalla.
 *   4. Expone botones de aceleración para la demo en vivo (Simular respuestas,
 *      Enviar nudge a rezagados y Cerrar encuesta por timeout).
 * =============================================================================
 */

"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BellRing,
  Check,
  Copy,
  FastForward,
  Sparkles,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import type { RoomActionPayload, RoomState } from "@/lib/types";
import type { BackendMode } from "@/lib/api-client";

interface DemoToolbarProps {
  room: RoomState;
  activeParticipantId: string;
  backendMode: BackendMode;
  busy: boolean;
  onSelectParticipant: (participantId: string) => void;
  onAction: (action: RoomActionPayload) => Promise<void>;
}

export function DemoToolbar({
  room,
  activeParticipantId,
  backendMode,
  busy,
  onSelectParticipant,
  onAction,
}: DemoToolbarProps) {
  const [copied, setCopied] = useState(false);

  const pendingPollCount = room.participants.filter(
    (p) => !p.preferences.responded
  ).length;

  /** Copia el URL actual de la sala para compartir con invitados reales o jurado. */
  async function handleCopyLink() {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback silencioso si el navegador bloquea clipboard
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0F131C]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3">
        {/* Identidad de la sala y estado de conexión */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-lg bg-[#FF5A36]/15 px-2.5 py-1.5 font-[family-name:var(--font-display)] text-sm font-bold tracking-tight text-[#FF7A5C] transition hover:bg-[#FF5A36]/25"
          >
            <Sparkles className="h-4 w-4" />
            Parkin
          </Link>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate font-[family-name:var(--font-display)] text-base font-semibold text-white">
                {room.title}
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                  backendMode === "live"
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                }`}
                title={
                  backendMode === "live"
                    ? "Conectado a las rutas /api/rooms/* reales (Persona 3)"
                    : "Usando motor local de demo (cambia automáticamente al detectar /api/rooms/*)"
                }
              >
                {backendMode === "live" ? (
                  <Wifi className="h-3 w-3" />
                ) : (
                  <WifiOff className="h-3 w-3" />
                )}
                {backendMode === "live" ? "API Real" : "Demo Local"}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {room.city} · {room.targetDate} · {room.participants.length} personas
            </p>
          </div>
        </div>

        {/* Selector rápido de persona (para demo en 1 pantalla) + Link compartible */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#161B26] px-2.5 py-1.5">
            <Users className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-xs text-slate-400">Hablando como:</span>
            <select
              aria-label="Cambiar perfil activo en el chat"
              value={activeParticipantId}
              onChange={(e) => onSelectParticipant(e.target.value)}
              className="bg-transparent text-xs font-semibold text-white outline-none"
            >
              {room.participants.map((p) => (
                <option key={p.id} value={p.id} className="bg-[#161B26] text-white">
                  {p.name} {p.isOrganizer ? "(Org)" : ""}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#161B26] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/25 hover:bg-[#1E2534]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Link copiado
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-slate-400" />
                Copiar link
              </>
            )}
          </button>

          {/* Controles rápidos exclusivos durante la fase de Encuesta */}
          {room.phase === "POLLING" && (
            <div className="flex items-center gap-1.5 border-l border-white/10 pl-2">
              <button
                type="button"
                disabled={busy || pendingPollCount === 0}
                onClick={() => onAction({ type: "SIMULATE_REPLIES" })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/20 px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/30 disabled:opacity-40"
                title="Simula respuestas realistas de invitados pendientes"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Simular respuestas
              </button>

              <button
                type="button"
                disabled={busy || pendingPollCount === 0}
                onClick={() => onAction({ type: "NUDGE_PENDING" })}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-40"
                title="Dispara un recordatorio automático del Encuestador a los rezagados"
              >
                <BellRing className="h-3.5 w-3.5" />
                Nudge ({pendingPollCount})
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => onAction({ type: "CLOSE_POLL" })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A36] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#FF6E4E] disabled:opacity-40"
                title="Cierra la encuesta inmediatamente y lanza al Planificador"
              >
                <FastForward className="h-3.5 w-3.5" />
                Cerrar encuesta
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
