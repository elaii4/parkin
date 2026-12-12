/**
 * =============================================================================
 * LANDING Y CREACIÓN DE SALA ("ARMAR PARKIN") — PERSONA 1 (FRONTEND)
 * =============================================================================
 * QUÉ HACE:
 *   Punto de entrada de la aplicación:
 *     - Presenta el flujo de los 4 agentes autónomos de Parkin.
 *     - Permite crear una sala en 1 clic (con preset listo para demo en vivo)
 *       y redirige inmediatamente a `/r/[roomId]` sin fricción de login.
 * =============================================================================
 */

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarCheck,
  CreditCard,
  MessageSquareText,
  Sparkles,
  Trophy,
} from "lucide-react";
import { createRoom } from "@/lib/api-client";

const AGENTS_OVERVIEW = [
  {
    name: "1. Encuestador",
    desc: "Lee el chat en lenguaje natural, extrae presupuesto, zona, vibe, hora y vetos duros, y persigue a los rezagados.",
    icon: MessageSquareText,
    color: "text-sky-300 border-sky-500/30 bg-sky-500/10",
  },
  {
    name: "2. Planificador",
    desc: "Descarta lugares por vetos duros y ejecuta un algoritmo ponderado transparente (35/30/20/15) para el Top 3.",
    icon: Trophy,
    color: "text-violet-300 border-violet-500/30 bg-violet-500/10",
  },
  {
    name: "3. Reservador",
    desc: "Confirma la mesa vía capa desacoplada de Providers, emite código PK-XXXX y genera el archivo .ics del evento.",
    icon: CalendarCheck,
    color: "text-amber-300 border-amber-500/30 bg-amber-500/10",
  },
  {
    name: "4. Cobrador",
    desc: "Calcula el split (equitativo o editable) + propina, genera QR individuales y recuerda solo a los pendientes.",
    icon: CreditCard,
    color: "text-emerald-300 border-emerald-500/30 bg-emerald-500/10",
  },
];

export default function HomePage() {
  const router = useRouter();
  const [title, setTitle] = useState("Parkin del Sábado");
  const [city, setCity] = useState("Ciudad de Panamá");
  const [targetDate, setTargetDate] = useState("Hoy sábado");
  const [organizerName, setOrganizerName] = useState("Eli");
  const [guestsText, setGuestsText] = useState("Ana, Luis, Sofía");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Crea la sala vía `api-client` (API real o fallback local) y abre `/r/[id]`. */
  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const guestNames = guestsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const { data } = await createRoom({
        title,
        city,
        currency: "USD",
        targetDate,
        organizerName,
        guestNames,
        useDemoPreset: true,
      });

      router.push(`/r/${data.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo crear la sala."
      );
      setSubmitting(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#0B0E14]">
      {/* Brillo ambiental sutil */}
      <div className="pointer-events-none absolute -top-40 left-1/2 h-96 w-[44rem] -translate-x-1/2 rounded-full bg-[#FF5A36]/15 blur-[120px]" />

      <div className="relative mx-auto flex max-w-6xl flex-col gap-10 px-6 py-12 lg:flex-row lg:items-center lg:py-20">
        {/* Columna izquierda: Propuesta de valor + los 4 agentes */}
        <div className="flex-1 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#FF5A36]/30 bg-[#FF5A36]/10 px-3 py-1 text-xs font-semibold text-[#FF8569]">
            <Sparkles className="h-3.5 w-3.5" />
            Deskathon · Agentes para todos
          </div>

          <div className="space-y-3">
            <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight text-white sm:text-5xl">
              ¿Se arma el parkin?{" "}
              <span className="text-[#FF5A36]">Ya quedó.</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-300">
              Un equipo de <strong>4 agentes autónomos</strong> que coordina tu
              salida grupal de punta a punta — sin 80 mensajes eternos y sin que
              el organizador persiga a nadie para decidir, reservar ni pagar.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {AGENTS_OVERVIEW.map((agent) => {
              const Icon = agent.icon;
              return (
                <div
                  key={agent.name}
                  className="rounded-2xl border border-white/10 bg-[#111622]/90 p-4"
                >
                  <div
                    className={`mb-2 inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold ${agent.color}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {agent.name}
                  </div>
                  <p className="text-xs leading-relaxed text-slate-400">
                    {agent.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Columna derecha: Formulario de 1 paso para crear la sala */}
        <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111622] p-6 shadow-2xl">
          <div className="mb-5">
            <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-white">
              Armar nuevo Parkin
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Sin login. Crea la sala, comparte el link o usa el simulador en vivo.
            </p>
          </div>

          <form onSubmit={handleCreate} className="space-y-4">
            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-slate-300">Nombre del plan</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#FF5A36]"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-slate-300">Ciudad</span>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0E14] px-3 py-2.5 text-sm text-white outline-none focus:border-[#FF5A36]"
                />
              </label>

              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-slate-300">Cuándo</span>
                <input
                  type="text"
                  required
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0E14] px-3 py-2.5 text-sm text-white outline-none focus:border-[#FF5A36]"
                />
              </label>
            </div>

            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-slate-300">Tu nombre (Organizador)</span>
              <input
                type="text"
                required
                value={organizerName}
                onChange={(e) => setOrganizerName(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#FF5A36]"
              />
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-slate-300">
                Invitados iniciales (separados por coma)
              </span>
              <input
                type="text"
                value={guestsText}
                onChange={(e) => setGuestsText(e.target.value)}
                placeholder="Ana, Luis, Sofía"
                className="w-full rounded-xl border border-white/10 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#FF5A36]"
              />
            </label>

            {error && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5A36] px-4 py-3 font-[family-name:var(--font-display)] text-sm font-bold text-white shadow-lg shadow-[#FF5A36]/20 transition hover:bg-[#FF6E4E] disabled:opacity-50"
            >
              {submitting ? "Creando sala..." : "Lanzar los 4 agentes"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
