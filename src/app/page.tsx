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
import { ArrowRight, Check, Copy, Link2, QrCode } from "lucide-react";
import type { AgentRole } from "@/lib/types";
import { createRoom } from "@/lib/api-client";
import {
  AgentDotSprite,
  OrganicBlobShape,
  OrganicScallopShape,
} from "@/components/AgentDotSprite";
import { QrCodeSvg } from "@/components/QrCodeSvg";

/**
 * Tarjeta Bento con burbuja orgánica reactiva al cursor:
 * - En reposo, la burbuja flota suavemente (`animate-blob-drift`).
 * - Al pasar y mover el mouse dentro de la tarjeta, la burbuja se desplaza
 *   siguiendo la posición del cursor dentro del contenedor sin salirse.
 */
function ReactiveAgentCard({
  agent,
  index,
}: {
  agent: {
    role: AgentRole;
    title: string;
    tagline: string;
    desc: string;
    cardBg: string;
    accentBlob: string;
  };
  index: number;
}) {
  const [offset, setOffset] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  function handleMouseMove(e: React.MouseEvent<HTMLElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    // Normaliza la posición del cursor dentro de la card a un rango [-1, 1]
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;
    // Desplaza la burbuja suavemente hacia el cursor manteniéndola dentro de la card
    setOffset({
      x: Math.round(relX * 70 - 18),
      y: Math.round(relY * 55 - 14),
      active: true,
    });
  }

  function handleMouseLeave() {
    setOffset({ x: 0, y: 0, active: false });
  }

  return (
    <article
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`group relative overflow-hidden rounded-[28px] border border-[#111318]/10 p-5 transition-colors duration-200 hover:border-[#111318]/25 ${agent.cardBg}`}
    >
      {/* Capa externa controlada por el cursor; capa interna mantiene el flotado orgánico */}
      <div
        className="pointer-events-none absolute -bottom-10 -right-10 h-36 w-36 transition-transform duration-300 ease-out"
        style={{
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${
            offset.active ? 1.2 : 1
          })`,
        }}
      >
        <OrganicBlobShape
          fill={agent.accentBlob}
          className="h-full w-full opacity-85 animate-blob-drift"
        />
      </div>

      {/* Personaje pixel-art original + píldora descriptiva */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex h-14 w-14 items-center justify-center rounded-[20px] border border-[#111318]/10 bg-white transition-transform duration-200 group-hover:scale-110">
          <AgentDotSprite
            role={agent.role}
            size={38}
            animate
            animationDelayMs={index * 240}
          />
        </div>
        <span className="rounded-full bg-white/85 px-3 py-1 font-mono text-[11px] font-semibold text-[#111318]">
          {agent.tagline}
        </span>
      </div>

      <div className="relative z-10 mt-4 space-y-1.5">
        <h3 className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight text-[#111318]">
          {agent.title}
        </h3>
        <p className="text-xs leading-relaxed text-[#111318]/75">{agent.desc}</p>
      </div>
    </article>
  );
}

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
  const [currency, setCurrency] = useState("USD");
  const [targetDate, setTargetDate] = useState("Hoy sábado");
  const [organizerName, setOrganizerName] = useState("Eli");
  const [guestsInput, setGuestsInput] = useState("");
  const [createdRoomId, setCreatedRoomId] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Construye el URL completo compartible para la sala recién creada. */
  const shareableUrl =
    createdRoomId && typeof window !== "undefined"
      ? `${window.location.origin}/r/${createdRoomId}`
      : createdRoomId
      ? `/r/${createdRoomId}`
      : "";

  /** Crea la sala y muestra el link compartible o el QR de invitación. */
  async function createSession(openQrImmediately: boolean) {
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const guestNames = guestsInput
        .split(",")
        .map((n) => n.trim())
        .filter(Boolean);

      const { data } = await createRoom({
        title,
        city,
        currency,
        targetDate,
        organizerName,
        guestNames,
        useDemoPreset: guestNames.length === 0 ? false : undefined,
      });

      // Marca en esta pestaña que quien creó la sala es el organizador (p_org)
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(
          `parkin_identity:${data.id}`,
          data.participants[0]?.id ?? "p_org"
        );
      }

      setCreatedRoomId(data.id);
      setShowQr(openQrImmediately);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo crear la sala."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    await createSession(false);
  }

  /** Copia el link de invitación al portapapeles. */
  async function handleCopyShareLink() {
    if (!shareableUrl || typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(shareableUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Fallback silencioso si el navegador restringe clipboard
    }
  }

  return (
    <main className="min-h-screen bg-[#F8F6F0] px-4 py-8 text-[#111318] sm:px-6 lg:px-10 lg:py-12">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Barra superior minimalista con wordmark editorial tipo BORECK */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="font-[family-name:var(--font-brand)] text-3xl leading-none tracking-[-0.04em] text-[#111318] uppercase transition-opacity hover:opacity-75 sm:text-4xl"
            title="Ir al inicio de Parkin"
          >
            PARKIN
          </Link>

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
            {/* Formas orgánicas decorativas (flotado continuo) */}
            <OrganicScallopShape
              fill="#A9BF7D"
              className="pointer-events-none absolute -top-10 right-12 h-28 w-28 opacity-90 animate-blob-drift"
            />
            <OrganicBlobShape
              fill="#FAD8EA"
              className="pointer-events-none absolute -bottom-16 -right-10 h-56 w-56 opacity-75 animate-blob-drift"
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
                  disabled={Boolean(createdRoomId)}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-2xl border border-[#111318]/15 bg-[#F8F6F0] px-4 py-2.5 text-sm font-medium text-[#111318] outline-none transition focus:border-[#111318] focus:bg-white disabled:opacity-60"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-[#111318]">Ciudad</span>
                  <input
                    type="text"
                    required
                    disabled={Boolean(createdRoomId)}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-2xl border border-[#111318]/15 bg-[#F8F6F0] px-4 py-2.5 text-sm font-medium text-[#111318] outline-none transition focus:border-[#111318] focus:bg-white disabled:opacity-60"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-[#111318]">Cuándo</span>
                  <input
                    type="text"
                    required
                    disabled={Boolean(createdRoomId)}
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full rounded-2xl border border-[#111318]/15 bg-[#F8F6F0] px-4 py-2.5 text-sm font-medium text-[#111318] outline-none transition focus:border-[#111318] focus:bg-white disabled:opacity-60"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-[#111318]">
                    Tu nombre (Organizador)
                  </span>
                  <input
                    type="text"
                    required
                    disabled={Boolean(createdRoomId)}
                    value={organizerName}
                    onChange={(e) => setOrganizerName(e.target.value)}
                    className="w-full rounded-2xl border border-[#111318]/15 bg-[#F8F6F0] px-4 py-2.5 text-sm font-medium text-[#111318] outline-none transition focus:border-[#111318] focus:bg-white disabled:opacity-60"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-[#111318]">Moneda</span>
                  <select
                    disabled={Boolean(createdRoomId)}
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full rounded-2xl border border-[#111318]/15 bg-[#F8F6F0] px-4 py-2.5 text-sm font-medium text-[#111318] outline-none transition focus:border-[#111318] focus:bg-white disabled:opacity-60"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="PAB">PAB (B/.)</option>
                    <option value="MXN">MXN ($)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#111318]">
                    Invitados iniciales (opcional)
                  </span>
                  {!createdRoomId && (
                    <button
                      type="button"
                      onClick={() => setGuestsInput("Ana, Luis, Sofía")}
                      className="text-[11px] font-semibold text-[#111318]/65 underline hover:text-[#111318]"
                    >
                      Cargar demo (Ana, Luis, Sofía)
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  disabled={Boolean(createdRoomId)}
                  value={guestsInput}
                  onChange={(e) => setGuestsInput(e.target.value)}
                  placeholder="Ej. Ana, Luis, Sofía (o déjalo vacío para invitar por link)"
                  className="w-full rounded-2xl border border-[#111318]/15 bg-[#F8F6F0] px-4 py-2.5 text-sm font-medium text-[#111318] placeholder:text-[#111318]/40 outline-none transition focus:border-[#111318] focus:bg-white disabled:opacity-60"
                />
              </label>

              {error && (
                <p className="rounded-2xl border border-rose-500/30 bg-[#FFD6DC] px-3.5 py-2 text-xs font-semibold text-[#111318]">
                  {error}
                </p>
              )}

              {!createdRoomId ? (
                <div className="mt-1 flex flex-col gap-2 sm:flex-row">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#111318] px-5 py-3.5 font-[family-name:var(--font-display)] text-sm font-bold text-white transition hover:bg-[#262B36] disabled:opacity-50"
                  >
                    <Link2 className="h-4 w-4" />
                    {submitting ? "Generando..." : "Generar link de la sala"}
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => createSession(true)}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-[#111318]/20 bg-[#FCE895] px-5 py-3.5 font-[family-name:var(--font-display)] text-sm font-bold text-[#111318] transition hover:bg-[#F5D75E] disabled:opacity-50"
                  >
                    <QrCode className="h-4 w-4" />
                    QR
                  </button>
                </div>
              ) : (
                <div className="space-y-3 rounded-[22px] border border-[#111318]/15 bg-[#CBEFD8] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#111318]">
                      ¡Sala lista! Invita por link o QR:
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowQr((v) => !v)}
                        className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#111318] hover:bg-[#F8F6F0]"
                      >
                        <QrCode className="h-3 w-3" />
                        {showQr ? "Ocultar QR" : "Ver QR"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCreatedRoomId(null);
                          setShowQr(false);
                        }}
                        className="text-[11px] font-semibold text-[#111318]/65 underline hover:text-[#111318]"
                      >
                        Crear otro
                      </button>
                    </div>
                  </div>

                  {showQr && (
                    <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-white/80 p-3">
                      <QrCodeSvg payload={shareableUrl} sizeClass="h-32 w-32" />
                      <span className="text-[11px] font-medium text-[#111318]/70">
                        Escanea para unirte directo a la sala
                      </span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 rounded-full border border-[#111318]/15 bg-white px-3 py-1.5">
                    <span className="min-w-0 flex-1 truncate font-mono text-xs font-semibold text-[#111318]">
                      {shareableUrl}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyShareLink}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#111318] px-3 py-1 text-[11px] font-bold text-white transition hover:bg-[#262B36]"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="h-3 w-3 text-[#CBEFD8]" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copiar
                        </>
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => router.push(`/r/${createdRoomId}`)}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#111318] px-5 py-3 font-[family-name:var(--font-display)] text-sm font-bold text-white transition hover:bg-[#262B36]"
                  >
                    Entrar a la sala con los 4 agentes
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </form>
          </div>
        </section>

        {/* FILA INFERIOR BENTO: 4 Tarjetas Modulares Pastel con Burbuja Reactiva */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {AGENTS_BENTO.map((agent, idx) => (
            <ReactiveAgentCard key={agent.role} agent={agent} index={idx} />
          ))}
        </section>
      </div>
    </main>
  );
}
