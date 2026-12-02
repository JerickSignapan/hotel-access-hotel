import { AppHeader } from "@/components/layout/app-header";
import { NoAuditYet, PageBody } from "@/components/layout/app-shell";
import { RoomsListView } from "@/components/rooms/rooms-list-view";
import { getAllRoomSummaries } from "@/server/rooms";

export default async function RoomMonitoringPage() {
  const rooms = await getAllRoomSummaries();
  return (
    <>
      <AppHeader title="Room Monitoring" breadcrumbs={[{ label: "Room Monitoring" }]} />
      <PageBody>{rooms ? <RoomsListView rooms={rooms} /> : <NoAuditYet />}</PageBody>
    </>
  );
}
