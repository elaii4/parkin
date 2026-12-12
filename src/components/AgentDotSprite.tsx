/**
 * =============================================================================
 * PERSONAJES PIXEL-ART ("DOTS") Y FORMAS ORGÁNICAS — PERSONA 1 (FRONTEND)
 * =============================================================================
 * QUÉ HACE:
 *   1. `AgentDotSprite`: Renderiza un muñequito pixel-art único (SVG con
 *      `shapeRendering="crispEdges"`) para cada uno de los 4 agentes de Parkin
 *      (+ Sistema), reemplazando las píldoras genéricas de número/nombre.
 *   2. `OrganicBlobShape` y `OrganicScallopShape`: Formas orgánicas planas
 *      (sin sombras pesadas) inspiradas en el diseño Bento editorial para dar
 *      dinamismo visual a la landing y tarjetas destacadas.
 * =============================================================================
 */

import type { AgentRole } from "@/lib/types";

interface AgentDotSpriteProps {
  role: AgentRole;
  /** Tamaño en px del cuadrado del sprite (default: 36). */
  size?: number;
  className?: string;
}

/**
 * Mascotas pixel-art de 12x12 para cada agente:
 * - ENCUESTADOR: Fantasmita azul curioso (escucha y pregunta en el chat)
 * - PLANIFICADOR: Conejito lavanda estratega (calcula pesos y vetos)
 * - RESERVADOR: Robot amarillo con consola (confirma mesa y .ics)
 * - COBRADOR: Invader verde menta (divide cuenta y persigue morosos)
 * - SISTEMA: Dot rosado redondo (estado general de sala)
 */
export function AgentDotSprite({
  role,
  size = 36,
  className = "",
}: AgentDotSpriteProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      className={`shrink-0 ${className}`}
      role="img"
      aria-label={`Personaje agente ${role}`}
    >
      {role === "ENCUESTADOR" && (
        <>
          {/* Fantasmita azul estilo retro */}
          <rect x="3" y="1" width="6" height="1" fill="#4BA3E3" />
          <rect x="2" y="2" width="8" height="7" fill="#4BA3E3" />
          <rect x="2" y="9" width="2" height="2" fill="#4BA3E3" />
          <rect x="5" y="9" width="2" height="2" fill="#4BA3E3" />
          <rect x="8" y="9" width="2" height="2" fill="#4BA3E3" />
          {/* Ojos de alto contraste */}
          <rect x="4" y="4" width="1" height="2" fill="#111318" />
          <rect x="7" y="4" width="1" height="2" fill="#111318" />
          {/* Notita musical coral */}
          <rect x="10" y="1" width="1" height="2" fill="#FF6B57" />
          <rect x="11" y="1" width="1" height="1" fill="#FF6B57" />
        </>
      )}

      {role === "PLANIFICADOR" && (
        <>
          {/* Conejito lavanda estratega */}
          <rect x="3" y="1" width="2" height="3" fill="#9E7BFF" />
          <rect x="7" y="1" width="2" height="3" fill="#9E7BFF" />
          <rect x="5" y="3" width="2" height="1" fill="#E39A3B" />
          <rect x="2" y="4" width="8" height="5" fill="#9E7BFF" />
          <rect x="1" y="6" width="1" height="1" fill="#9E7BFF" />
          <rect x="10" y="6" width="2" height="1" fill="#111318" />
          <rect x="3" y="9" width="2" height="2" fill="#9E7BFF" />
          <rect x="7" y="9" width="2" height="2" fill="#9E7BFF" />
          {/* Ojos */}
          <rect x="4" y="6" width="1" height="2" fill="#111318" />
          <rect x="7" y="6" width="1" height="2" fill="#111318" />
        </>
      )}

      {role === "RESERVADOR" && (
        <>
          {/* Robot amarillo con visor crema */}
          <rect x="2" y="2" width="8" height="7" fill="#E6C245" />
          <rect x="3" y="3" width="6" height="4" fill="#FFFDF5" />
          {/* Bracitos */}
          <rect x="1" y="5" width="1" height="1" fill="#7A5230" />
          <rect x="10" y="5" width="1" height="1" fill="#7A5230" />
          {/* Botones */}
          <rect x="4" y="8" width="1" height="1" fill="#B98A1A" />
          <rect x="7" y="8" width="1" height="1" fill="#B98A1A" />
          {/* Patitas */}
          <rect x="3" y="9" width="2" height="2" fill="#E6C245" />
          <rect x="7" y="9" width="2" height="2" fill="#E6C245" />
          {/* Ojos */}
          <rect x="4" y="4" width="1" height="2" fill="#111318" />
          <rect x="7" y="4" width="1" height="2" fill="#111318" />
        </>
      )}

      {role === "COBRADOR" && (
        <>
          {/* Invader verde menta con antenas */}
          <rect x="3" y="1" width="1" height="2" fill="#46C27E" />
          <rect x="8" y="1" width="1" height="2" fill="#46C27E" />
          <rect x="2" y="3" width="8" height="4" fill="#46C27E" />
          <rect x="1" y="4" width="1" height="2" fill="#46C27E" />
          <rect x="10" y="4" width="1" height="2" fill="#46C27E" />
          {/* Monedita naranja */}
          <rect x="10" y="6" width="2" height="2" fill="#F07B3F" />
          {/* Piernas */}
          <rect x="3" y="7" width="1" height="3" fill="#46C27E" />
          <rect x="8" y="7" width="1" height="3" fill="#46C27E" />
          <rect x="2" y="10" width="2" height="1" fill="#46C27E" />
          <rect x="8" y="10" width="2" height="1" fill="#46C27E" />
          {/* Ojos */}
          <rect x="4" y="4" width="1" height="2" fill="#111318" />
          <rect x="7" y="4" width="1" height="2" fill="#111318" />
        </>
      )}

      {role === "SISTEMA" && (
        <>
          {/* Dot rosado redondo */}
          <rect x="4" y="2" width="4" height="1" fill="#F57DB0" />
          <rect x="3" y="3" width="6" height="6" fill="#F57DB0" />
          <rect x="2" y="4" width="8" height="4" fill="#F57DB0" />
          {/* Lazo celeste */}
          <rect x="3" y="7" width="6" height="1" fill="#4BA3E3" />
          {/* Manitos amarillas */}
          <rect x="1" y="5" width="1" height="2" fill="#F2CA4E" />
          <rect x="10" y="5" width="1" height="2" fill="#F2CA4E" />
          {/* Patitas */}
          <rect x="4" y="9" width="1" height="2" fill="#F57DB0" />
          <rect x="7" y="9" width="1" height="2" fill="#F57DB0" />
          {/* Ojos */}
          <rect x="4" y="5" width="1" height="2" fill="#111318" />
          <rect x="7" y="5" width="1" height="2" fill="#111318" />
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
