/**
 * =============================================================================
 * RUTA DIRECTA AL RECORRIDO AUTOMÁTICO (/recorrido) — PARKIN
 * =============================================================================
 * Permite entrar directamente al Splash o al recorrido multipanel desde URL.
 * =============================================================================
 */

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SplashShowcase } from "@/components/SplashShowcase";
import { MultipanelSimulation } from "@/components/MultipanelSimulation";

export default function RecorridoPage() {
  const router = useRouter();
  const [started, setStarted] = useState(false);

  if (!started) {
    return (
      <SplashShowcase
        onStartTour={() => setStarted(true)}
        onOpenManual={() => router.push("/?mode=manual")}
      />
    );
  }

  return <MultipanelSimulation onBackToSplash={() => setStarted(false)} />;
}
