import type { ReactNode } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { requireUser } from "@/server/auth";
import { countNewAnomalies, getSettings, listNewFindings } from "@/server/repo";

/** "Kekehyu Business Hotel", or "Hotel — Branch" when the property differs. */
function hotelLabel(hotelName: string, property: string) {
  return !property || property === hotelName ? hotelName : `${hotelName} — ${property}`;
}

export default async function AppLayout({ children }: { children: ReactNode }) {
  // Validates the session against MongoDB; middleware only checks the cookie exists.
  const user = await requireUser();
  const [newAnomalies, settings, notifications] = await Promise.all([
    countNewAnomalies(),
    getSettings(),
    listNewFindings(),
  ]);
  return (
    <AppShell
      user={user}
      badges={{ newAnomalies }}
      hotelLabel={hotelLabel(settings.hotelName, settings.property)}
      notifications={notifications}
    >
      {children}
    </AppShell>
  );
}
