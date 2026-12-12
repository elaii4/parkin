/**
 * =============================================================================
 * GENERADOR DE CÓDIGO QR SVG REAL (ISO/IEC 18004) — PERSONA 1 (FRONTEND)
 * =============================================================================
 * Genera un código QR SVG auténtico y escaneable por cualquier cámara móvil
 * usando `qrcode` de forma síncrona, con zona de silencio (quiet zone) blanca.
 * =============================================================================
 */

import QRCode from "qrcode";

interface QrCodeSvgProps {
  payload: string;
  sizeClass?: string;
}

export function QrCodeSvg({
  payload,
  sizeClass = "h-36 w-36",
}: QrCodeSvgProps) {
  const safePayload = payload.trim() || "https://parkin.app";
  const qr = QRCode.create(safePayload, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const data = qr.modules.data;

  const segments: string[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (data[y * size + x]) {
        segments.push(`M${x},${y}h1v1h-1z`);
      }
    }
  }

  const quiet = 2;

  return (
    <svg
      viewBox={`${-quiet} ${-quiet} ${size + quiet * 2} ${size + quiet * 2}`}
      shapeRendering="crispEdges"
      className={`${sizeClass} rounded-2xl border border-[#111318]/15 bg-white`}
      role="img"
      aria-label={`Código QR escaneable: ${safePayload}`}
    >
      <rect
        x={-quiet}
        y={-quiet}
        width={size + quiet * 2}
        height={size + quiet * 2}
        fill="#FFFFFF"
      />
      <path d={segments.join("")} fill="#111318" />
    </svg>
  );
}
