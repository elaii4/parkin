/**
 * =============================================================================
 * PERSONAJES PIXEL-ART ORIGINALES ("PARKIN DOTS") Y FORMAS ORGÁNICAS
 * =============================================================================
 * QUÉ HACE:
 *   1. `AgentDotSprite`: Personajes pixel-art originales (grilla nítida 16x16
 *      con `shapeRendering="crispEdges"`) creados específicamente para los 4
 *      agentes de Parkin (+ Sistema):
 *        - ENCUESTADOR: Criatura celeste con antenita y burbuja de chat.
 *        - PLANIFICADOR: Estratega lavanda con gafitas y destello de idea.
 *        - RESERVADOR: Concierge dorado con gorrito y ticket de reserva.
 *        - COBRADOR: Gatito menta con monedita dorada.
 *        - SISTEMA: Mochi rosado con gorrito de celebración.
 *   2. `OrganicScallopShape` y `OrganicBlobShape`: Formas orgánicas planas
 *      para el sistema visual Bento UI sin sombras pesadas.
 * =============================================================================
 */

import type { AgentRole } from "@/lib/types";

interface AgentDotSpriteProps {
  role: AgentRole;
  /** Tamaño en px del cuadrado del sprite (default: 36). */
  size?: number;
  className?: string;
  /** Activa el saltito animado (`animate-parkin-hop`) para la pantalla principal. */
  animate?: boolean;
  /** Retraso en ms para escalonar la ola de saltos entre los 4 agentes. */
  animationDelayMs?: number;
}

export function AgentDotSprite({
  role,
  size = 36,
  className = "",
  animate = false,
  animationDelayMs = 0,
}: AgentDotSpriteProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      style={
        animate && animationDelayMs > 0
          ? { animationDelay: `${animationDelayMs}ms` }
          : undefined
      }
      className={`shrink-0 ${animate ? "animate-parkin-hop" : ""} ${className}`}
      role="img"
      aria-label={`Personaje original del agente ${role}`}
    >
      {/* 1. ENCUESTADOR — Criatura celeste preguntona con antenita y burbujita */}
      {role === "ENCUESTADOR" && (
        <>
          {/* Antena */}
          <rect x="6" y="1" width="2" height="1" fill="#FF6B57" />
          <rect x="6" y="2" width="1" height="2" fill="#3E9CE6" />
          {/* Cuerpo redondeado */}
          <rect x="3" y="4" width="7" height="1" fill="#3E9CE6" />
          <rect x="2" y="5" width="9" height="6" fill="#3E9CE6" />
          <rect x="3" y="11" width="7" height="1" fill="#3E9CE6" />
          {/* Patitas juguetonas */}
          <rect x="3" y="12" width="2" height="2" fill="#2A7FC2" />
          <rect x="8" y="12" width="2" height="2" fill="#2A7FC2" />
          {/* Ojos + mejillas */}
          <rect x="4" y="7" width="1" height="2" fill="#111318" />
          <rect x="8" y="7" width="1" height="2" fill="#111318" />
          <rect x="3" y="9" width="1" height="1" fill="#FFA6B8" />
          <rect x="9" y="9" width="1" height="1" fill="#FFA6B8" />
          {/* Mini burbuja de chat al costado */}
          <rect x="12" y="3" width="3" height="3" fill="#111318" />
          <rect x="13" y="4" width="1" height="1" fill="#FFFFFF" />
          <rect x="12" y="6" width="1" height="1" fill="#111318" />
        </>
      )}

      {/* 2. PLANIFICADOR — Estratega lavanda con gafitas y corona de precisión */}
      {role === "PLANIFICADOR" && (
        <>
          {/* Coronita / estrella de cálculo */}
          <rect x="7" y="1" width="2" height="1" fill="#F2C94C" />
          <rect x="6" y="2" width="4" height="1" fill="#F2C94C" />
          {/* Orejitas tipo búho */}
          <rect x="3" y="3" width="2" height="2" fill="#8F6BFF" />
          <rect x="11" y="3" width="2" height="2" fill="#8F6BFF" />
          {/* Cuerpo */}
          <rect x="3" y="5" width="10" height="7" fill="#8F6BFF" />
          <rect x="2" y="7" width="1" height="3" fill="#8F6BFF" />
          <rect x="13" y="7" width="1" height="3" fill="#8F6BFF" />
          {/* Patitas */}
          <rect x="4" y="12" width="2" height="2" fill="#6D49DB" />
          <rect x="10" y="12" width="2" height="2" fill="#6D49DB" />
          {/* Gafitas de estratega */}
          <rect x="4" y="6" width="3" height="3" fill="#111318" />
          <rect x="9" y="6" width="3" height="3" fill="#111318" />
          <rect x="7" y="7" width="2" height="1" fill="#111318" />
          <rect x="5" y="7" width="1" height="1" fill="#FFFFFF" />
          <rect x="10" y="7" width="1" height="1" fill="#FFFFFF" />
          {/* Piquito */}
          <rect x="7" y="9" width="2" height="1" fill="#F2C94C" />
        </>
      )}

      {/* 3. RESERVADOR — Concierge dorado con gorrito y ticket de mesa */}
      {role === "RESERVADOR" && (
        <>
          {/* Gorrito de concierge */}
          <rect x="5" y="1" width="5" height="2" fill="#111318" />
          <rect x="4" y="3" width="7" height="1" fill="#FF6B57" />
          {/* Cuerpo dorado */}
          <rect x="3" y="4" width="8" height="8" fill="#EBBF36" />
          <rect x="4" y="5" width="6" height="4" fill="#FFFDF5" />
          {/* Ojos */}
          <rect x="5" y="6" width="1" height="2" fill="#111318" />
          <rect x="8" y="6" width="1" height="2" fill="#111318" />
          {/* Corbatín */}
          <rect x="6" y="10" width="2" height="1" fill="#111318" />
          {/* Patitas */}
          <rect x="4" y="12" width="2" height="2" fill="#C99B1C" />
          <rect x="8" y="12" width="2" height="2" fill="#C99B1C" />
          {/* Mini ticket / calendario .ics en la mano */}
          <rect x="12" y="6" width="3" height="4" fill="#FFFFFF" />
          <rect x="12" y="6" width="3" height="1" fill="#FF6B57" />
          <rect x="13" y="8" width="1" height="1" fill="#111318" />
        </>
      )}

      {/* 4. COBRADOR — Gatito menta con monedita dorada */}
      {role === "COBRADOR" && (
        <>
          {/* Orejitas de gato */}
          <rect x="3" y="2" width="2" height="2" fill="#3BC279" />
          <rect x="9" y="2" width="2" height="2" fill="#3BC279" />
          <rect x="4" y="3" width="1" height="1" fill="#A6F0C6" />
          <rect x="9" y="3" width="1" height="1" fill="#A6F0C6" />
          {/* Cuerpo menta */}
          <rect x="2" y="4" width="10" height="8" fill="#3BC279" />
          <rect x="1" y="7" width="1" height="2" fill="#3BC279" />
          {/* Patitas */}
          <rect x="3" y="12" width="2" height="2" fill="#279A5C" />
          <rect x="9" y="12" width="2" height="2" fill="#279A5C" />
          {/* Carita */}
          <rect x="4" y="6" width="1" height="2" fill="#111318" />
          <rect x="9" y="6" width="1" height="2" fill="#111318" />
          <rect x="6" y="8" width="2" height="1" fill="#111318" />
          <rect x="3" y="8" width="1" height="1" fill="#FFA6B8" />
          <rect x="10" y="8" width="1" height="1" fill="#FFA6B8" />
          {/* Monedita dorada flotando */}
          <rect x="13" y="5" width="2" height="3" fill="#F2C94C" />
          <rect x="13" y="6" width="1" height="1" fill="#FFFDF5" />
        </>
      )}

      {/* 5. SISTEMA — Mochi rosado con gorrito de fiesta */}
      {role === "SISTEMA" && (
        <>
          {/* Gorrito de fiesta */}
          <rect x="7" y="1" width="2" height="1" fill="#F2C94C" />
          <rect x="6" y="2" width="4" height="2" fill="#4BA3E3" />
          {/* Cuerpo mochi */}
          <rect x="4" y="4" width="8" height="1" fill="#F26EA8" />
          <rect x="3" y="5" width="10" height="6" fill="#F26EA8" />
          <rect x="4" y="11" width="8" height="1" fill="#F26EA8" />
          {/* Bracitos */}
          <rect x="2" y="7" width="1" height="2" fill="#F26EA8" />
          <rect x="13" y="7" width="1" height="2" fill="#F26EA8" />
          {/* Patitas */}
          <rect x="5" y="12" width="2" height="2" fill="#D44C88" />
          <rect x="9" y="12" width="2" height="2" fill="#D44C88" />
          {/* Ojos + sonrisa */}
          <rect x="5" y="7" width="1" height="2" fill="#111318" />
          <rect x="10" y="7" width="1" height="2" fill="#111318" />
          <rect x="7" y="9" width="2" height="1" fill="#111318" />
        </>
      )}
    </svg>
  );
}

/** Forma orgánica tipo nube/flor (scallop) para acentos decorativos Bento. */
export function OrganicScallopShape({
  className = "",
  fill = "#A3B87C",
}: {
  className?: string;
  fill?: string;
}) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M60 4C69 4 74 13 83 16C92 19 102 15 108 23C114 31 108 41 111 50C114 59 120 66 116 76C112 86 101 86 95 94C89 102 88 112 78 115C68 118 62 110 53 111C44 112 37 119 28 114C19 109 20 98 14 90C8 82 2 76 4 66C6 56 15 52 16 42C17 32 11 23 18 16C25 9 35 15 44 12C53 9 51 4 60 4Z"
        fill={fill}
      />
    </svg>
  );
}

/** Forma orgánica fluida para fondos de tarjetas sin sombras pesadas. */
export function OrganicBlobShape({
  className = "",
  fill = "#F6C8EA",
}: {
  className?: string;
  fill?: string;
}) {
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M44.7,-58.6C57.6,-49.2,67.5,-35.3,73.1,-19.3C78.7,-3.3,79.9,14.8,73.2,29.5C66.5,44.2,51.9,55.4,36.1,63.3C20.3,71.2,3.4,75.8,-13.7,74.1C-30.8,72.4,-48,64.4,-59.8,51.2C-71.6,38,-78,19.5,-77.1,1.6C-76.2,-16.4,-68.1,-33.8,-55.4,-43.4C-42.7,-53,-25.4,-54.8,-9.2,-59.4C7,-64,31.8,-68,44.7,-58.6Z"
        transform="translate(100 100)"
        fill={fill}
      />
    </svg>
  );
}
