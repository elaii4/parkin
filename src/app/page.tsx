/**
 * =============================================================================
 * LANDING BENTO UI ("ARMAR PARKIN") — PERSONA 1 (FRONTEND)
 * =============================================================================
 * DISEÑO:
 *   - Cuadrícula modular Bento con esquinas muy redondeadas (`rounded-[28px]`).
 *   - Fondo claro blanco hueso (`#F8F6F0`), paleta pastel de alto contraste,
 *     tipografía negra profunda (`#111318`), botones en píldora y cero sombras
 *     pesadas.
 *   - Formas orgánicas planas (`OrganicScallopShape`, `OrganicBlobShape`).
 *   - Cada uno de los 4 agentes se presenta con su personaje pixel-art
 *     (`AgentDotSprite`) en lugar de píldoras genéricas de número/nombre.
 * =============================================================================
 */

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import type { AgentRole } from "@/lib/types";
import { createRoom } from "@/lib/api-client";
import {
  AgentDotSprite,
  OrganicBlobShape,
  OrganicScallopShape,
} from "@/components/AgentDotSprite";

const AGENTS_BENTO: Array<{
  role: AgentRole;
  title: string;
  tagline: string;
  desc: string;
  cardBg: string;
  accentBlob: string;
}> = [
  {
    role: "ENCUESTADOR",
    title: "Encuestador",
    tagline: "Escucha el chat",
    desc: "Extrae presupuesto, zona, vibe, hora y vetos duros desde lenguaje natural y manda nudges a rezagados.",
    cardBg: "bg-[#D5E6FF]",
    accentBlob: "#B7D3FF",
  },
  {
    role: "PLANIFICADOR",
    title: "Planificador",
    tagline: "Score 35/30/20/15",
    desc: "Filtra vetos duros al instante y calcula un ranking ponderado transparente con explicación para el Top 3.",
    cardBg: "bg-[#E7DCFF]",
    accentBlob: "#D4C0FF",
  },
  {
    role: "RESERVADOR",
    title: "Reservador",
    tagline: "Mesa + .ics",
    desc: "Confirma el lugar vía capa desacoplada de Providers, emite código PK-XXXX y genera el evento de calendario.",
    cardBg: "bg-[#FCE895]",
    accentBlob: "#F5D75E",
  },
  {
    role: "COBRADOR",
    title: "Cobrador",
    tagline: "Split + QR",
    desc: "Divide equitativo o por persona + propina, genera QR individuales y recuerda solo a los morosos.",
    cardBg: "bg-[#CBEFD8]",
    accentBlob: "#A6E2BD",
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

  /** Crea la sala vía `api-client` (API real o fallback local) y navega a `/r/[id]`. */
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
    <main className="min-h-screen bg-[#F8F6F0] px-4 py-8 text-[#111318] sm:px-6 lg:px-10 lg:py-12">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Barra superior minimalista */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="rounded-full bg-[#111318] px-4 py-2 font-[family-name:var(--font-display)] text-base font-extrabold tracking-tight text-white transition hover:bg-[#262B36]"
              title="Ir al inicio de Parkin"
            >
              Parkin
            </Link>
            <span className="rounded-full border border-[#111318]/15 bg-white px-3 py-1 text-[11px] font-semibold text-[#111318]">
              Deskathon · Agentes para todos
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#FAD8EA] px-3 py-1 text-xs font-semibold text-[#111318]">
              4 Agentes Autónomos
            </span>
            <span className="rounded-full bg-[#CBEFD8] px-3 py-1 text-xs font-semibold text-[#111318]">
              Sin login · Link compartible
            </span>
          </div>
        </header>

        {/* FILA SUPERIOR BENTO: Hero tipográfico (7 cols) + Formulario crear sala (5 cols) */}
        <section className="grid gap-5 lg:grid-cols-12">
          {/* Tarjeta Hero con formas orgánicas planas */}
          <div className="relative flex flex-col justify-between overflow-hidden rounded-[32px] border border-[#111318]/10 bg-white p-7 sm:p-9 lg:col-span-7">
            {/* Formas orgánicas decorativas (cero sombras) */}
            <OrganicScallopShape
              fill="#A9BF7D"
              className="pointer-events-none absolute -top-10 right-12 h-28 w-28 opacity-90"
            />
            <OrganicBlobShape
              fill="#FAD8EA"
              className="pointer-events-none absolute -bottom-16 -right-10 h-56 w-56 opacity-75"
            />

            <div className="relative z-10 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#F8F6F0] px-3.5 py-1.5 text-xs font-semibold text-[#111318]">
                <span className="h-2 w-2 rounded-full bg-[#46C27E]" />
                De 80 mensajes eternos a 1 plan cerrado
              </div>

              <h1 className="font-[family-name:var(--font-display)] text-4xl font-extrabold leading-[1.06] tracking-tight text-[#111318] sm:text-5xl lg:text-[3.4rem]">
                ¿Se arma el parkin?{" "}
                <span className="block italic font-medium text-[#111318]">
                  Ya quedó.
                </span>
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-[#111318]/75">
                Un equipo coordinado de{" "}
                <strong className="font-bold text-[#111318]">
                  4 agentes inteligentes
                </strong>{" "}
                que encuesta al grupo, pondera el lugar ideal respetando vetos,
                reserva la mesa y reparte la cuenta sin que persigas a nadie.
              </p>
            </div>

            {/* Strip inferior con los 4 muñequitos en fila + métricas */}
            <div className="relative z-10 mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#111318]/10 pt-5">
              <div className="flex items-center gap-2">
                {(["ENCUESTADOR", "PLANIFICADOR", "RESERVADOR", "COBRADOR"] as AgentRole[]).map(
                  (role, idx) => (
                    <div
                      key={role}
                      className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#111318]/10 bg-[#F8F6F0] transition-transform duration-200 hover:scale-110"
                      title={role}
                    >
                      <AgentDotSprite
                        role={role}
                        size={30}
                        animate
                        animationDelayMs={idx * 220}
                      />
                    </div>
                  )
                )}
              </div>

              <div className="flex items-center gap-5">
                <div>
                  <p className="font-mono text-xl font-bold text-[#111318]">4</p>
                  <p className="text-[11px] font-medium text-[#111318]/60">
                    Agentes en vivo
                  </p>
                </div>
                <div className="h-8 w-px bg-[#111318]/10" />
                <div>
                  <p className="font-mono text-xl font-bold text-[#111318]">100%</p>
                  <p className="text-[11px] font-medium text-[#111318]/60">
                    Punta a punta
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Tarjeta Bento de Formulario: Armar nuevo Parkin */}
          <div className="relative overflow-hidden rounded-[32px] border border-[#111318]/10 bg-[#FFFDF8] p-7 lg:col-span-5">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-[#111318]">
                  Armar nuevo Parkin
                </h2>
                <p className="mt-1 text-xs text-[#111318]/65">
                  Crea la sala en 1 paso y comparte el link o usa el simulador.
                </p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FCE895] transition-transform duration-200 hover:scale-110">
                <AgentDotSprite role="SISTEMA" size={28} animate animationDelayMs={300} />
              </div>
            </div>

            <form onSubmit={handleCreate} className="space-y-3.5">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[#111318]">Nombre del plan</span>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-2xl border border-[#111318]/15 bg-[#F8F6F0] px-4 py-2.5 text-sm font-medium text-[#111318] outline-none transition focus:border-[#111318] focus:bg-white"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-[#111318]">Ciudad</span>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-2xl border border-[#111318]/15 bg-[#F8F6F0] px-4 py-2.5 text-sm font-medium text-[#111318] outline-none transition focus:border-[#111318] focus:bg-white"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-[#111318]">Cuándo</span>
                  <input
                    type="text"
                    required
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full rounded-2xl border border-[#111318]/15 bg-[#F8F6F0] px-4 py-2.5 text-sm font-medium text-[#111318] outline-none transition focus:border-[#111318] focus:bg-white"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[#111318]">
                  Tu nombre (Organizador)
                </span>
                <input
                  type="text"
                  required
                  value={organizerName}
                  onChange={(e) => setOrganizerName(e.target.value)}
                  className="w-full rounded-2xl border border-[#111318]/15 bg-[#F8F6F0] px-4 py-2.5 text-sm font-medium text-[#111318] outline-none transition focus:border-[#111318] focus:bg-white"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[#111318]">
                  Invitados iniciales (separados por coma)
                </span>
                <input
                  type="text"
                  value={guestsText}
                  onChange={(e) => setGuestsText(e.target.value)}
                  placeholder="Ana, Luis, Sofía"
                  className="w-full rounded-2xl border border-[#111318]/15 bg-[#F8F6F0] px-4 py-2.5 text-sm font-medium text-[#111318] outline-none transition focus:border-[#111318] focus:bg-white"
                />
              </label>

              {error && (
                <p className="rounded-2xl border border-rose-500/30 bg-[#FFD6DC] px-3.5 py-2 text-xs font-semibold text-[#111318]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-1 flex w-full items-center justify-center gap-2 rounded-full bg-[#111318] px-6 py-3.5 font-[family-name:var(--font-display)] text-sm font-bold text-white transition hover:bg-[#262B36] disabled:opacity-50"
              >
                {submitting ? "Creando sala..." : "Lanzar los 4 agentes"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </section>

        {/* FILA INFERIOR BENTO: 4 Tarjetas Modulares Pastel con Personajes Pixel-Art */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {AGENTS_BENTO.map((agent, idx) => (
            <article
              key={agent.role}
              className={`relative overflow-hidden rounded-[28px] border border-[#111318]/10 p-5 ${agent.cardBg}`}
            >
              <OrganicBlobShape
                fill={agent.accentBlob}
                className="pointer-events-none absolute -bottom-10 -right-10 h-32 w-32 opacity-75"
              />

              {/* Reemplazo de la píldora de número/nombre por el personaje pixel-art */}
              <div className="relative z-10 flex items-center justify-between gap-2">
                <div className="flex h-14 w-14 items-center justify-center rounded-[20px] border border-[#111318]/10 bg-white transition-transform duration-200 hover:scale-110">
                  <AgentDotSprite
                    role={agent.role}
                    size={38}
                    animate
                    animationDelayMs={idx * 240}
                  />
                </div>
                <span className="rounded-full bg-white/80 px-3 py-1 font-mono text-[11px] font-semibold text-[#111318]">
                  {agent.tagline}
                </span>
              </div>

              <div className="relative z-10 mt-4 space-y-1.5">
                <h3 className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight text-[#111318]">
                  {agent.title}
                </h3>
                <p className="text-xs leading-relaxed text-[#111318]/75">
                  {agent.desc}
                </p>
              </div>
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
