import { NextResponse } from "next/server";
import { z } from "zod";
import {
  assertValidRoomId,
  handleApiError,
  parseJsonBody,
} from "@/lib/server/http-errors";
import { getParkinRuntime } from "@/lib/server/parkin-runtime";
import type { RoomActionPayload } from "@/lib/types";

export const dynamic = "force-dynamic";

const actionSchema: z.ZodType<RoomActionPayload> = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("JOIN_GUEST"),
    name: z.string().trim().min(1, "El nombre del invitado es obligatorio.").max(60),
  }),
  z.object({ type: z.literal("SIMULATE_REPLIES") }),
  z.object({ type: z.literal("NUDGE_PENDING") }),
  z.object({ type: z.literal("CLOSE_POLL") }),
  z.object({
    type: z.literal("CONFIRM_VENUE"),
    venueId: z.string().trim().min(1, "venueId es obligatorio."),
  }),
  z.object({
    type: z.literal("UPDATE_SPLIT"),
    subtotal: z.number().finite().nonnegative(),
    tipPercent: z.number().finite().nonnegative().max(100),
    splitMode: z.enum(["EQUAL", "CUSTOM"]),
    customAmounts: z.record(z.string(), z.number().finite().nonnegative()).optional(),
  }),
  z.object({
    type: z.literal("MARK_PAID"),
    participantId: z.string().trim().min(1, "participantId es obligatorio."),
  }),
  z.object({ type: z.literal("NUDGE_UNPAID") }),
]);

const DEMO_GUEST_NAMES = ["Ana", "Luis", "Sofía"];

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await context.params;
    const id = assertValidRoomId(rawId);
    const raw = await parseJsonBody(request);
    const action = actionSchema.parse(raw);

    const { store, orchestrator } = getParkinRuntime();
    const updated = await store.update(id, async (current) => {
      if (action.type === "JOIN_GUEST") {
        const clean = action.name.trim().toLowerCase();
        if (current.participants.some((p) => p.name.toLowerCase() === clean)) {
          return current;
        }
      }

      if (
        action.type === "SIMULATE_REPLIES" &&
        current.phase === "POLLING" &&
        current.participants.length < 2
      ) {
        let state = current;
        for (const guestName of DEMO_GUEST_NAMES) {
          if (
            !state.participants.some(
              (p) => p.name.toLowerCase() === guestName.toLowerCase()
            )
          ) {
            state = await orchestrator.dispatchAction(state, {
              type: "JOIN_GUEST",
              name: guestName,
            });
          }
        }
        return orchestrator.dispatchAction(state, action);
      }

      return orchestrator.dispatchAction(current, action);
    });

    return NextResponse.json(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
