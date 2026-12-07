"use server";

import type { ReservationDetail } from "@/lib/reservation-query";
import type { ActionResult } from "./actions";
import { requireUser } from "./auth";
import { getCurrentAudit } from "./repo";
import { loadReservationDetail } from "./reservation-detail";

/** Door activity for one reservation, loaded when it is selected (not all stays up front). */
export async function getReservationDetail(reservationId: string): Promise<ActionResult<ReservationDetail>> {
  await requireUser();
  if (typeof reservationId !== "string" || reservationId.length > 80) return { ok: false, error: "Unknown reservation." };
  const current = await getCurrentAudit();
  if (!current) return { ok: false, error: "No audit yet." };
  const detail = await loadReservationDetail(current.run.id, reservationId);
  return detail ? { ok: true, data: detail } : { ok: false, error: "Unknown reservation." };
}
