import type { Reservation } from "@/lib/types";

const at = (date: string, time: string) => `${date}T${time}`;
const IN = "14:00";
const OUT = "11:00";

/** Guest reservation report sample (Nov 27 – Dec 6, 2026). */
export const reservations: Reservation[] = [
  { id: "RSV-2026-1048", guest: "Juan Dela Cruz", rooms: ["305"], status: "Checked Out", checkIn: at("2026-12-01", IN), checkOut: at("2026-12-03", OUT), guests: 2 },
  { id: "RSV-2026-1051", guest: "Maria Santos", rooms: ["208"], status: "Checked In", checkIn: at("2026-12-02", IN), checkOut: at("2026-12-04", OUT), guests: 2 },
  { id: "RSV-2026-1049", guest: "Ramon Santos (family)", rooms: ["206", "207"], status: "Checked In", checkIn: at("2026-12-01", IN), checkOut: at("2026-12-05", OUT), guests: 6 },
  { id: "RSV-2026-1053", guest: "Ravi Patel (conference group)", rooms: ["511", "512", "513"], status: "Checked In", checkIn: at("2026-12-02", IN), checkOut: at("2026-12-04", OUT), guests: 7 },
  { id: "RSV-2026-1050", guest: "Paolo Rivera", rooms: ["314"], status: "Checked In", checkIn: at("2026-12-01", IN), checkOut: at("2026-12-04", OUT), guests: 2 },
  { id: "RSV-2026-1046", guest: "Grace Uy", rooms: ["501"], status: "Checked In", checkIn: at("2026-11-30", IN), checkOut: at("2026-12-04", OUT), guests: 3 },
  { id: "RSV-2026-1052", guest: "Hannah Lee", rooms: ["404"], status: "Checked In", checkIn: at("2026-12-02", IN), checkOut: at("2026-12-05", OUT), guests: 2 },
  { id: "RSV-2026-1039", guest: "Ana Lim", rooms: ["309"], status: "Checked Out", checkIn: at("2026-11-30", IN), checkOut: at("2026-12-03", OUT), guests: 1 },
  { id: "RSV-2026-1044", guest: "Kenji Tanaka", rooms: ["402"], status: "Checked Out", checkIn: at("2026-11-30", IN), checkOut: at("2026-12-02", OUT), guests: 1 },
  { id: "RSV-2026-1045", guest: "Emily Chen", rooms: ["302"], status: "Checked Out", checkIn: at("2026-11-29", IN), checkOut: at("2026-12-02", OUT), guests: 1 },
  { id: "RSV-2026-1033", guest: "Liza Gomez", rooms: ["216"], status: "Checked Out", checkIn: at("2026-11-29", IN), checkOut: at("2026-12-01", OUT), guests: 1 },
  { id: "RSV-2026-1012", guest: "Mark Villareal", rooms: ["412"], status: "Checked Out", checkIn: at("2026-11-27", IN), checkOut: at("2026-11-29", OUT), guests: 1 },
  { id: "RSV-2026-1055", guest: "Daniel Kim", rooms: ["410"], status: "Reserved", checkIn: at("2026-12-04", IN), checkOut: at("2026-12-06", OUT), guests: 2 },
  { id: "RSV-2026-1054", guest: "Sofia Reyes", rooms: ["215"], status: "Cancelled", checkIn: at("2026-12-03", IN), checkOut: at("2026-12-05", OUT), guests: 2 },
  // In-house guests seen in the doorlock sample (below the fold in the design).
  { id: "RSV-2026-1040", guest: "Isabel Cruz", rooms: ["303"], status: "Checked In", checkIn: at("2026-11-30", IN), checkOut: at("2026-12-04", OUT), guests: 2 },
  { id: "RSV-2026-1041", guest: "Nina Aquino", rooms: ["403"], status: "Checked In", checkIn: at("2026-11-30", IN), checkOut: at("2026-12-05", OUT), guests: 1 },
  { id: "RSV-2026-1042", guest: "Sofia Ramos", rooms: ["313"], status: "Checked In", checkIn: at("2026-11-30", IN), checkOut: at("2026-12-04", OUT), guests: 2 },
  { id: "RSV-2026-1043", guest: "Yuki Mori", rooms: ["213"], status: "Checked In", checkIn: at("2026-11-30", IN), checkOut: at("2026-12-05", OUT), guests: 1 },
  { id: "RSV-2026-1047", guest: "Jose Bautista", rooms: ["306"], status: "Checked In", checkIn: at("2026-11-30", IN), checkOut: at("2026-12-04", OUT), guests: 2 },
];

export function findReservation(id: string | undefined) {
  return id ? reservations.find((r) => r.id === id) : undefined;
}
