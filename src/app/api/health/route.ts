import { NextResponse } from "next/server";
import { getParkinRuntime } from "@/lib/server/parkin-runtime";

export const dynamic = "force-dynamic";

export async function GET() {
  const { store, venueProvider } = getParkinRuntime();
  return NextResponse.json({
    ok: true,
    store: store.getDiagnostics(),
    venueProvider: {
      name: venueProvider.name,
      googlePlacesEnabled: venueProvider.hasExternalProvider,
    },
    geminiConfigured: Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()),
    timestamp: new Date().toISOString(),
  });
}
