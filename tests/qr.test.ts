import { describe, expect, it } from "vitest";
import QRCode from "qrcode";

describe("real QR generation", () => {
  it("generates an ISO/IEC 18004 QR matrix of at least 21x21 modules", () => {
    const qr = QRCode.create("https://parkin-amber.vercel.app/r/abc123", {
      errorCorrectionLevel: "M",
    });
    expect(qr.modules.size).toBeGreaterThanOrEqual(21);
    expect(qr.modules.data.length).toBe(qr.modules.size * qr.modules.size);
    // Top-left 7x7 finder pattern border is solid 1s
    for (let x = 0; x < 7; x++) {
      expect(qr.modules.data[x]).toBe(1);
    }
  });
});
