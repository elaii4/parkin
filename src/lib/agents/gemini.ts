import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output, zodSchema } from "ai";
import type { z } from "zod";

export interface AgentLanguage {
  generate<T>(schema: z.ZodType<T>, system: string, input: unknown): Promise<T | undefined>;
}

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_TIMEOUT_MS = 4_500;

export function getConfiguredGeminiModel(
  env: NodeJS.ProcessEnv = process.env
): string {
  return env.PARKIN_GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

export function createGeminiLanguage(): AgentLanguage {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  const google = apiKey ? createGoogleGenerativeAI({ apiKey }) : undefined;
  const modelId = getConfiguredGeminiModel();

  return {
    async generate<T>(schema: z.ZodType<T>, system: string, input: unknown) {
      if (!google) return undefined;
      try {
        const { output } = await generateText({
          model: google(modelId),
          output: Output.object({ schema: zodSchema<T>(schema) }),
          system,
          prompt: JSON.stringify(input),
          maxRetries: 0,
          abortSignal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
        });
        return output;
      } catch (err) {
        console.warn(
          `[Gemini:${modelId}] Fallback determinístico:`,
          err instanceof Error ? err.message : "Error desconocido"
        );
        return undefined;
      }
    },
  };
}
