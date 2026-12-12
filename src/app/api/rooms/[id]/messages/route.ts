import { NextResponse } from "next/server";
import { z } from "zod";
import {
  assertValidRoomId,
  handleApiError,
  parseJsonBody,
} from "@/lib/server/http-errors";
import { getParkinRuntime } from "@/lib/server/parkin-runtime";

export const dynamic = "force-dynamic";

const sendMessageSchema = z.object({
  senderId: z.string().trim().min(1, "senderId es obligatorio."),
  senderName: z.string().trim().min(1, "senderName es obligatorio."),
  content: z.string().trim().min(1, "El mensaje no puede estar vacío.").max(1000),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await context.params;
    const id = assertValidRoomId(rawId);
    const raw = await parseJsonBody(request);
    const payload = sendMessageSchema.parse(raw);

    const { store, orchestrator } = getParkinRuntime();
    const updated = await store.update(id, (current) =>
      orchestrator.sendMessage(current, payload)
    );
    return NextResponse.json(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
