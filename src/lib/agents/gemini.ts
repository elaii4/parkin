import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output, zodSchema } from "ai";
import type { z } from "zod";

export interface AgentLanguage {
  generate<T>(schema: z.ZodType<T>, system: string, input: unknown): Promise<T | undefined>;
}

export function createGeminiLanguage(): AgentLanguage {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  const google = apiKey ? createGoogleGenerativeAI({ apiKey }) : undefined;

  return {
    async generate<T>(schema: z.ZodType<T>, system: string, input: unknown) {
      if (!google) return undefined;
      try {
        const { output } = await generateText({
          model: google(process.env.PARKIN_GEMINI_MODEL ?? "gemini-3.5-flash-lite"),
          output: Output.object({ schema: zodSchema<T>(schema) }),
          system,
          prompt: JSON.stringify(input),
          maxRetries: 0,
          abortSignal: AbortSignal.timeout(3500),
        });
        return output;
      } catch {
        return undefined;
      }
    },
  };
}
