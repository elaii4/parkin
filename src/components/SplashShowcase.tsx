/**
 * =============================================================================
 * SPLASH DE BIENVENIDA CON ORQUESTA ANIMADA DE AGENTES — PARKIN
 * =============================================================================
 * QUÉ HACE:
 *   Pantalla inicial en estética Bento UI (fondo blanco hueso `#F8F6F0`,
 *   wordmark `PARKIN` en Abril Fatface, pasteles de alto contraste, formas
 *   orgánicas y cero sombras pesadas) donde se ven los 4 agentes originales
 *   (`AgentDotSprite`) trabajando en secuencia antes de iniciar el recorrido
 *   automático multipanel.
 * =============================================================================
 */

"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Play, SlidersHorizontal } from "lucide-react";
import type { AgentRole } from "@/lib/types";
import {
  AgentDotSprite,
  OrganicBlobShape,
  OrganicScallopShape,
} from "./AgentDotSprite";
import { AGENT_META } from "./agent-meta";

interface SplashShowcaseProps {
  onStartTour: () => void;
  onOpenManual: () => void;
}

const ORCHESTRA_STEPS: Array<{
  role: AgentRole;
  status: string;
  metric: string;
}> = [
  {
    role: "ENCUESTADOR",
    status: "Extrayendo presupuesto, zona y vetos del chat...",
    metric: "NLP + Nudge",
  },
  {
    role: "PLANIFICADOR",
    status: "Filtrando vetos duros y ponderando 35/30/20/15...",
    metric: "Top 3 exacto",
  },
  {
    role: "RESERVADOR",
    status: "Confirmando mesa PK-XXXX y generando .ics...",
    metric: "Reserva + .ics",
  },
  {
    role: "COBRADOR",
    status: "Dividiendo cuenta + propina y enviando QR...",
    metric: "Split 100%",
  },
];

export function SplashShowcase({
  onStartTour,
  onOpenManual,
}: SplashShowcaseProps) {
  const [activeIdx, setActiveIdx] = useState(0);

  // Cicla la posta visual entre los 4 agentes para mostrarlos trabajando en vivo
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % ORCHESTRA_STEPS.length);
    }, 1700);
    return () => clearInterval(timer);
  }, []);

  const current = ORCHESTRA_STEPS[activeIdx];
  const currentMeta = AGENT_META[current.role];

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#F8F6F0] px-4 py-10 text-[#111318]">
      {/* Formas orgánicas planas de fondo */}
      <OrganicScallopShape
        fill="#A9BF7D"
        className="pointer-events-none absolute -left-12 -top-12 h-48 w-48 opacity-65 animate-blob-drift"
      />
      <OrganicBlobShape
        fill="#FAD8EA"
        className="pointer-events-none absolute -bottom-20 -right-16 h-72 w-72 opacity-75 animate-blob-drift"
      />
      <OrganicBlobShape
        fill="#D5E6FF"
        className="pointer-events-none absolute right-10 top-10 h-44 w-44 opacity-60 animate-blob-drift"
      />

      {/* Contenedor Bento Central */}
      <div className="relative z-10 w-full max-w-4xl space-y-6 rounded-[36px] border border-[#111318]/10 bg-white p-7 text-center sm:p-11">
        {/* Wordmark PARKIN */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#F8F6F0] px-3.5 py-1 text-xs font-bold text-[#111318]">
            <span
              className="h-2 w-2 rounded-full transition-colors duration-300"
              style={{ backgroundColor: currentMeta.accentHex }}
            />
            Sistema Multi-Agente en Vivo
          </div>

          <h1 className="font-[family-name:var(--font-brand)] text-6xl leading-none tracking-[-0.04em] text-[#111318] uppercase sm:text-7xl">
            PARKIN
          </h1>

          <p className="font-[family-name:var(--font-display)] text-xl font-bold text-[#111318] sm:text-2xl">
            ¿Se arma el parkin?{" "}
            <span className="italic font-medium">Ya quedó.</span>
          </p>
        </div>

        {/* Escenario animado donde trabajan los 4 agentes */}
        <div className="rounded-[28px] border border-[#111318]/10 bg-[#F8F6F0] p-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {ORCHESTRA_STEPS.map((step, idx) => {
              const isActive = idx === activeIdx;
              const meta = AGENT_META[step.role];
              return (
                <div
                  key={step.role}
                  style={
                    isActive
                      ? {
                          backgroundColor: meta.pulseBgHex,
                          borderColor: meta.accentHex,
                        }
                      : undefined
                  }
                  className={`relative flex flex-col items-center gap-2 rounded-[22px] border p-4 transition-all duration-300 ${
                    isActive
                      ? "scale-[1.03]"
                      : "border-[#111318]/10 bg-white opacity-75"
                  }`}
                >
                  {/* Indicador pulsante cuando este agente tiene la posta */}
                  {isActive && (
                    <span className="absolute right-3 top-3 flex h-2.5 w-2.5">
                      <span
                        className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-80"
                        style={{ backgroundColor: meta.accentHex }}
                      />
                      <span
                        className="relative inline-flex h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: meta.accentHex }}
                      />
                    </span>
                  )}

                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#111318]/10 bg-white">
                    <AgentDotSprite
                      role={step.role}
                      size={38}
                      animate={isActive}
                    />
                  </div>

                  <div className="space-y-0.5">
                    <p className="font-[family-name:var(--font-display)] text-sm font-bold text-[#111318]">
                      {meta.label}
                    </p>
                    <span className="inline-block rounded-full bg-white/85 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#111318]/75">
                      {step.metric}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Barra de estado viva mostrando qué está ejecutando el agente activo */}
          <div
            className="mt-4 flex flex-wrap items-center justify-center gap-2 rounded-full border px-4 py-2 text-xs font-bold text-[#111318] transition-colors duration-300"
            style={{
              backgroundColor: currentMeta.pulseBgHex,
              borderColor: `${currentMeta.accentHex}66`,
            }}
          >
            <AgentDotSprite role={current.role} size={18} />
            <span>{currentMeta.label}:</span>
            <span className="font-medium text-[#111318]/80">
              {current.status}
            </span>
          </div>
        </div>

        {/* Botones de acción en píldora */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onStartTour}
            className="inline-flex items-center gap-2.5 rounded-full bg-[#111318] px-8 py-4 font-[family-name:var(--font-display)] text-base font-bold text-white transition hover:bg-[#262B36]"
          >
            <Play className="h-4 w-4 fill-white" />
            Comenzar recorrido
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenManual}
            className="inline-flex items-center gap-2 rounded-full border border-[#111318]/20 bg-[#F8F6F0] px-6 py-4 font-[family-name:var(--font-display)] text-sm font-bold text-[#111318] transition hover:bg-[#EFECE4]"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Modo manual
          </button>
        </div>
      </div>
    </main>
  );
}
