import type { InvestigationNote } from "@/lib/types";

export const investigationNotes: InvestigationNote[] = [
  {
    id: "N-1",
    anomalyId: "AN-1203-01",
    author: "A. Cruz",
    at: "Dec 3 · 4:12 PM",
    text: "No late checkout recorded in PMS. Calling guest to confirm.",
  },
  {
    id: "N-2",
    anomalyId: "AN-1203-02",
    author: "J. Ramos",
    at: "Dec 3 · 9:40 AM",
    text: "Requested Floor 4 corridor CCTV from Security for 2:00–3:00 AM.",
  },
  {
    id: "N-3",
    anomalyId: "AN-1203-04",
    author: "Rina Villanueva",
    at: "Dec 3 · 10:15 AM",
    text: "M. Reyes checked 507 after a leak report from 407 below. Work order WO-3321 attached.",
  },
];

export function notesFor(anomalyId: string) {
  return investigationNotes.filter((n) => n.anomalyId === anomalyId);
}
