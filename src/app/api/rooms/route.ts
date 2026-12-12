import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, parseJsonBody } from "@/lib/server/http-errors";
import { buildInitialRoomState, getParkinRuntime } from "@/lib/server/parkin-runtime";

export const dynamic = "force-dynamic";

const createRoomSchema = z.object({
  title: z.string().trim().min(1, "El nombre del plan es obligatorio.").max(120),
  city: z.string().trim().min(1, "La ciudad es obligatoria.").max(80),
  currency: z.string().trim().min(1).max(10).default("USD"),
  targetDate: z.string().trim().min(1, "La fecha objetivo es obligatoria.").max(80),
  organizerName: z
    .string()
    .trim()
    .min(1, "El nombre del organizador es obligatorio.")
    .max(60),
  guestNames: z.array(z.string().trim().max(60)).max(25).default([]),
  useDemoPreset: z.boolean().optional(),
});

export async function POST(request: Request) {
  try {
    const raw = await parseJsonBody(request);
    const payload = createRoomSchema.parse(raw);
    const { store } = getParkinRuntime();
    const initial = buildInitialRoomState(payload);
    const created = await store.create(initial);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
