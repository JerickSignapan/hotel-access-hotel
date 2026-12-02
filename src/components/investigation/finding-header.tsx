import { Button } from "@/components/ui/button";
import { RiskBadge, StatusBadge } from "@/components/shared/badges";
import { Panel } from "@/components/shared/panel";
import type { Anomaly, ReviewStatus } from "@/lib/types";

export function FindingHeader({
  anomaly,
  status,
  detectedAt,
  onExport,
}: {
  anomaly: Anomaly;
  status: ReviewStatus;
  detectedAt: string;
  onExport: () => void;
}) {
  return (
    <Panel className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-5">
      <RiskBadge risk={anomaly.risk} suffix="risk" className="h-7 px-3 text-[13.5px]" />
      <div className="min-w-0 flex-1">
        <h2 className="text-ink text-[20px] leading-tight font-bold">
          {anomaly.category} · Room {anomaly.room}
        </h2>
        <p className="text-ink-soft mt-1 text-[13.5px]">
          {anomaly.id} · Detected {detectedAt} · Floor {anomaly.floor}
        </p>
      </div>
      <div className="flex items-center gap-4">
        <StatusBadge status={status} className="h-7 px-3 text-[13px]" />
        <Button
          variant="outline"
          onClick={onExport}
          className="border-input text-ink h-[38px] rounded-lg px-3.5 text-[13.5px] font-semibold shadow-none"
        >
          Export finding
        </Button>
      </div>
    </Panel>
  );
}
