import { NextResponse } from "next/server";
import { getConfiguredGeminiModel } from "@/lib/agents/gemini";
import { getParkinRuntime } from "@/lib/server/parkin-runtime";

export const dynamic = "force-dynamic";

export async function GET() {
  const { store, venueProvider } = getParkinRuntime();
  const storeHealth = await store.checkHealth();
  return NextResponse.json({
    ok: true,
    store: storeHealth,
    venueProvider: {
      name: venueProvider.name,
      googlePlacesEnabled: venueProvider.hasExternalProvider,
    },
    geminiConfigured: Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()),
    geminiModel: getConfiguredGeminiModel(),
    timestamp: new Date().toISOString(),
  });
}
