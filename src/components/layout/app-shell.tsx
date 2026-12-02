import type { ReactNode } from "react";

import type { SessionUser } from "@/lib/auth/roles";
import { HotelProvider } from "./hotel-context";
import type { NavBadges } from "./nav-config";
import { Sidebar } from "./sidebar";
import { SidebarProvider } from "./sidebar-context";

/** Sidebar + scrolling main column. Each page renders its own <AppHeader>. */
export function AppShell({
  user,
  badges,
  hotelLabel,
  children,
}: {
  user: SessionUser;
  badges: NavBadges;
  hotelLabel: string;
  children: ReactNode;
}) {
  return (
    <HotelProvider label={hotelLabel}>
      <SidebarProvider>
        <div className="bg-page flex min-h-screen">
          <Sidebar user={user} badges={badges} />
          <div className="flex min-w-0 flex-1 flex-col">{children}</div>
        </div>
      </SidebarProvider>
    </HotelProvider>
  );
}

/** Standard page body padding (28px on desktop, per the design). */
export function PageBody({ children }: { children: ReactNode }) {
  return <main className="flex-1 px-4 py-5 sm:px-7 sm:py-6">{children}</main>;
}

/** Shown when the database has no completed audit yet. */
export function NoAuditYet() {
  return (
    <div className="border-hairline text-ink-soft rounded-xl border bg-white p-6 text-[14px]">
      <p className="text-ink text-[16px] font-bold">No audit data yet</p>
      <p className="mt-1">
        Upload a doorlock report and a reservation report to run the first audit, or load the
        sample audit with <code className="bg-secondary rounded px-1">npm run db:seed -- --sample-data</code>.
      </p>
    </div>
  );
}
