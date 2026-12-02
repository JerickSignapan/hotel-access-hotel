import type { Anomaly } from "@/lib/types";

/** Reservation each finding relates to (vacant-room findings have none). */
const reservationLinks: Record<string, string> = {
  "AN-1203-01": "RSV-2026-1048",
  // Card G-88213 was last encoded for this stay.
  "AN-1203-02": "RSV-2026-1012",
  "AN-1202-06": "RSV-2026-1033",
  "AN-1202-03": "RSV-2026-1051",
  "AN-1202-07": "RSV-2026-1044",
  "AN-1203-10": "RSV-2026-1046",
  "AN-1203-08": "RSV-2026-1050",
  "AN-1202-05": "RSV-2026-1039",
};

const recommendationLists: Record<string, string[]> = {
  "AN-1203-01": [
    "Verify the card holder.",
    "Confirm if the room was occupied or undergoing maintenance.",
    "Check whether the card should have been deactivated.",
    "Review the room’s complete access history.",
  ],
};

/** Findings from audit AUD-2026-031 (Dec 1 – Dec 3, 2026). */
const findings: Anomaly[] = [
  {
    id: "AN-1203-01",
    risk: "high",
    room: "305",
    floor: 3,
    guest: "Juan Dela Cruz",
    cardType: "GUEST",
    holder: "Juan Dela Cruz",
    accessAt: "Dec 3 · 11:35 AM",
    category: "Post-Checkout Access",
    evidenceCount: 4,
    status: "new",
    shortExplanation:
      "Four guest-card openings after the 11:00 AM checkout, with no active reservation.",
    reservationStatus: "Checked Out",
    relatedCheckout: "Dec 3, 2026 · 11:00 AM",
    explanation:
      "Room 305 recorded four guest-card access events after the reservation checkout date. No active reservation was matched during the flagged period. This pattern is unusual and should be verified with the front desk.",
    recommendation:
      "Ask the front desk whether a late checkout was granted. If not, deactivate the card and review the room’s full access history.",
  },
  {
    id: "AN-1203-02",
    risk: "high",
    room: "412",
    floor: 4,
    guest: null,
    cardType: "GUEST",
    holder: "Card G-88213 (no name)",
    accessAt: "Dec 3 · 2:14 AM",
    category: "Vacant Room Access",
    evidenceCount: 3,
    status: "under-review",
    shortExplanation:
      "Guest card opened a vacant room three times between 2:14 and 2:47 AM.",
    reservationStatus: "No active reservation",
    relatedCheckout: "Nov 29, 2026 · 11:00 AM",
    explanation:
      "Room 412 has had no active reservation since Nov 29, yet guest card G-88213 opened the door three times between 2:14 AM and 2:47 AM on Dec 3. The card was last encoded for reservation RSV-2026-1012, which checked out on Nov 29. There may be a valid explanation, but it should be verified.",
    recommendation:
      "Identify who card G-88213 was last issued to, and review corridor CCTV for Floor 4 between 2:00 and 3:00 AM.",
  },
  {
    id: "AN-1202-06",
    risk: "high",
    room: "216",
    floor: 2,
    guest: "Liza Gomez",
    cardType: "GUEST",
    holder: "Liza Gomez",
    accessAt: "Dec 2 · 10:05 PM",
    category: "Guest Card Usage Review",
    evidenceCount: 2,
    status: "under-review",
    shortExplanation:
      "Previous guest’s card worked 35 hours after checkout in a now-vacant room.",
    reservationStatus: "Checked Out",
    relatedCheckout: "Dec 1, 2026 · 11:00 AM",
    explanation:
      "The guest card issued to Liza Gomez opened Room 216 twice on Dec 2, about 35 hours after her recorded checkout. No new reservation exists for the room. A guest card would normally stop working at checkout.",
    recommendation: "Check the card’s encoded expiry and block the card; confirm who used it.",
  },
  {
    id: "AN-1203-04",
    risk: "medium",
    room: "507",
    floor: 5,
    guest: null,
    cardType: "MASTER",
    holder: "M. Reyes (Night Manager)",
    accessAt: "Dec 3 · 3:42 AM",
    category: "Staff Access Audit",
    evidenceCount: 1,
    status: "reviewed",
    shortExplanation:
      "MASTER card entry to a vacant room at 3:42 AM with no linked work order.",
    reservationStatus: "Vacant (no reservation)",
    relatedCheckout: null,
    explanation:
      "A MASTER card opened vacant Room 507 at 3:42 AM. MASTER cards are authorised, so this is not treated as a violation, but overnight entry to a vacant room falls inside the unusual-hours window and no related work order was found.",
    recommendation: "Confirm the reason with M. Reyes and attach any work order to this finding.",
  },
  {
    id: "AN-1202-03",
    risk: "medium",
    room: "208",
    floor: 2,
    guest: "Maria Santos",
    cardType: "GUEST",
    holder: "Maria Santos",
    accessAt: "Dec 2 · 9:10 PM",
    category: "Repeated Access",
    evidenceCount: 14,
    status: "new",
    shortExplanation:
      "14 openings in 26 minutes by the registered guest; exceeds the repeat threshold.",
    reservationStatus: "Checked In",
    relatedCheckout: "Dec 4, 2026 · 11:00 AM",
    explanation:
      "The registered guest’s card opened Room 208 fourteen times within 26 minutes. The guest is checked in, so the access itself is authorised; only the frequency is unusual. Possible causes include a lock fault, a door not latching, or luggage being moved.",
    recommendation:
      "Check the lock’s battery and sensor log, and ask the guest whether they had trouble with the door.",
  },
  {
    id: "AN-1202-09",
    risk: "medium",
    room: "212",
    floor: 2,
    guest: null,
    cardType: "EMERGENCY",
    holder: "SECURITY DESK",
    accessAt: "Dec 2 · 7:45 PM",
    category: "Staff Access Audit",
    evidenceCount: 1,
    status: "under-review",
    shortExplanation: "EMERGENCY card used on a vacant room; no logged reason found.",
    reservationStatus: "Vacant (no reservation)",
    relatedCheckout: null,
    explanation:
      "An EMERGENCY card opened vacant Room 212 at 7:45 PM. Under the audit rule for EMERGENCY cards, every use needs a logged reason; none was found in the reservation notes.",
    recommendation: "Ask Security for the incident log entry and attach it to this finding.",
  },
  {
    id: "AN-1202-07",
    risk: "medium",
    room: "402",
    floor: 4,
    guest: "Kenji Tanaka",
    cardType: "GUEST",
    holder: "Kenji Tanaka",
    accessAt: "Dec 2 · 12:20 PM",
    category: "Post-Checkout Access",
    evidenceCount: 1,
    status: "new",
    shortExplanation: "Single guest-card opening 1 hour 20 minutes after checkout.",
    reservationStatus: "Checked Out",
    relatedCheckout: "Dec 2, 2026 · 11:00 AM",
    explanation:
      "A single guest-card opening 1 hour 20 minutes after checkout, beyond the 30-minute grace period. This often means a guest came back for luggage, but no late-checkout note was found on the reservation.",
    recommendation:
      "Check with the bell desk for luggage storage; mark as false positive if confirmed.",
  },
  {
    id: "AN-1203-10",
    risk: "low",
    room: "501",
    floor: 5,
    guest: "Grace Uy",
    cardType: "MASTER",
    holder: "HOUSEKEEPING",
    accessAt: "Dec 3 · 10:05 AM",
    category: "Repeated Access",
    evidenceCount: 6,
    status: "reviewed",
    shortExplanation:
      "Six HOUSEKEEPING openings within 40 minutes during the service window.",
    reservationStatus: "Checked In",
    relatedCheckout: "Dec 4, 2026 · 11:00 AM",
    explanation:
      "Six HOUSEKEEPING openings within 40 minutes during the morning service window. Housekeeping access is expected and not treated as suspicious; it is flagged only because it exceeds the repeated-access threshold.",
    recommendation: "Confirm against the housekeeping schedule.",
  },
  {
    id: "AN-1203-08",
    risk: "low",
    room: "314",
    floor: 3,
    guest: "Paolo Rivera",
    cardType: "GUEST",
    holder: "Paolo Rivera",
    accessAt: "Dec 3 · 4:10 AM",
    category: "Unusual Time Access",
    evidenceCount: 1,
    status: "new",
    shortExplanation: "Guest-card opening at 4:10 AM by a checked-in guest.",
    reservationStatus: "Checked In",
    relatedCheckout: "Dec 4, 2026 · 11:00 AM",
    explanation:
      "Guest-card opening at 4:10 AM. The guest has an active reservation and used their own card, so this is very likely a late return. It is flagged only because it falls inside the unusual-hours window.",
    recommendation: "No action needed unless the pattern repeats.",
  },
  {
    id: "AN-1202-05",
    risk: "low",
    room: "309",
    floor: 3,
    guest: "Ana Lim",
    cardType: "GUEST",
    holder: "(blank)",
    accessAt: "Dec 2 · 4:20 PM",
    category: "Unknown / Incomplete Record",
    evidenceCount: 1,
    status: "new",
    shortExplanation: "Guest-card opening with no holder or issuer recorded.",
    reservationStatus: "Checked Out",
    relatedCheckout: "Dec 3, 2026 · 11:00 AM",
    explanation:
      "A guest-card opening in Room 309 has no holder or issuer recorded. The room had an active reservation at the time, so the access is likely legitimate, but the record cannot be tied to a person.",
    recommendation: "Check the encoder log for cards issued to this reservation.",
  },
  {
    id: "AN-1201-11",
    risk: "low",
    room: "310",
    floor: 3,
    guest: null,
    cardType: "AUTH",
    holder: "AUTH-07",
    accessAt: "Dec 1 · 5:30 PM",
    category: "Unknown / Incomplete Record",
    evidenceCount: 1,
    status: "resolved",
    shortExplanation: "AUTH card with an unlisted holder opened a vacant room.",
    reservationStatus: "Vacant (no reservation)",
    relatedCheckout: null,
    explanation:
      "An AUTH card with holder “AUTH-07” opened vacant Room 310. This holder is not on the authorised staff list, so the record cannot be classified. It may be a renamed staff card.",
    recommendation: "Match AUTH-07 against the encoder’s card register.",
  },
];

export const anomalies: Anomaly[] = findings.map((a) => ({
  ...a,
  reservationId: reservationLinks[a.id],
  recommendations: recommendationLists[a.id],
}));

export function findAnomaly(id: string) {
  return anomalies.find((a) => a.id === id);
}
