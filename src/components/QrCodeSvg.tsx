/**
 * =============================================================================
 * GENERADOR DE CÓDIGO QR SVG DETERMINÍSTICO — PERSONA 1 (FRONTEND)
 * =============================================================================
 * Genera un patrón QR visual limpio en SVG sin dependencias ni llamadas externas,
 * reutilizado tanto para invitar amigos a la sala (`/r/[roomId]`) como para
 * los cobros individuales en `PaymentCard`.
 * =============================================================================
 */

interface QrCodeSvgProps {
  payload: string;
  sizeClass?: string;
}

export function QrCodeSvg({
  payload,
  sizeClass = "h-36 w-36",
}: QrCodeSvgProps) {
  const size = 15;
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const cells: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inTopLeft = x < 4 && y < 4;
      const inTopRight = x >= size - 4 && y < 4;
      const inBottomLeft = x < 4 && y >= size - 4;

      if (inTopLeft || inTopRight || inBottomLeft) {
        const lx = inTopRight ? x - (size - 4) : x;
        const ly = inBottomLeft ? y - (size - 4) : y;
        const isBorder = lx === 0 || ly === 0 || lx === 3 || ly === 3;
        const isCenter = lx === 1 && ly === 1;
        if (isBorder || isCenter) cells.push({ x, y });
        continue;
      }

      const bit =
        ((hash >>> ((x * 7 + y * 13) % 24)) ^ (x * y + payload.length)) & 1;
      if (bit === 1) cells.push({ x, y });
    }
  }

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className={`${sizeClass} rounded-2xl border border-[#111318]/15 bg-white p-2.5`}
      role="img"
      aria-label={`Código QR: ${payload}`}
    >
      {cells.map((c) => (
        <rect
          key={`${c.x}-${c.y}`}
          x={c.x}
          y={c.y}
          width={1}
          height={1}
          fill="#111318"
        />
      ))}
    </svg>
  );
}
