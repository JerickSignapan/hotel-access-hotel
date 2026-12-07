import { notFound } from "next/navigation";

import { AppHeader } from "@/components/layout/app-header";
import { PageBody } from "@/components/layout/app-shell";
import { RoomHeader } from "@/components/rooms/room-header";
import { RoomHistoryTable } from "@/components/rooms/room-history-table";
import {
  AccessFrequencyCard,
  HoldersCard,
  RoomReservationsCard,
} from "@/components/rooms/room-overview-cards";
import { getRoomSummary } from "@/server/rooms";

export default async function RoomActivityPage({
  params,
}: {
  params: Promise<{ room: string }>;
}) {
  const { room } = await params;
  if (!/^\d{1,5}$/.test(room)) notFound();
  const summary = await getRoomSummary(room);
  if (!summary) notFound();
  // The door history goes to its table only; the cards get the summary without it.
  const { events, ...rest } = summary;
  const lean = { ...rest, events: [] };

  return (
    <>
      <AppHeader
        title="Room Activity"
        breadcrumbs={[{ label: "Room Monitoring", href: "/rooms" }, { label: `Room ${room}` }]}
      />
      <PageBody>
        <div className="space-y-4.5">
          <RoomHeader summary={lean} />
          <div className="grid gap-4.5 lg:grid-cols-3">
            <RoomReservationsCard summary={lean} />
            <AccessFrequencyCard summary={lean} />
            <HoldersCard summary={lean} />
          </div>
          <RoomHistoryTable events={events} room={room} />
        </div>
      </PageBody>
    </>
  );
}
