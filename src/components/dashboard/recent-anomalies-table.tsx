import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CardTypeBadge, RiskBadge, StatusBadge } from "@/components/shared/badges";
import { Panel, PanelHeader } from "@/components/shared/panel";
import type { Anomaly } from "@/lib/types";

const columns = [
  "Risk level",
  "Room",
  "Card type",
  "Holder",
  "Date & time",
  "Anomaly type",
  "AI explanation",
  "Status",
  "Action",
];

export function RecentAnomaliesTable({ anomalies }: { anomalies: Anomaly[] }) {
  return (
    <Panel className="overflow-hidden">
      <PanelHeader
        className="px-[18px] pt-[18px] pb-4"
        title="Recent anomalies"
        subtitle="Flagged for human verification — a flag is not a finding of wrongdoing."
        action={
          <Button
            asChild
            variant="outline"
            className="border-input text-ink h-9 rounded-lg px-3.5 text-[13.5px] font-semibold shadow-none"
          >
            <Link href="/anomalies">View all anomalies</Link>
          </Button>
        }
      />

      <Table className="min-w-[1040px] text-[13.5px]">
        <TableHeader>
          <TableRow className="border-hairline bg-surface-muted border-t hover:bg-transparent">
            {columns.map((c) => (
              <TableHead
                key={c}
                className="text-ink-soft h-[38px] px-3 text-[12.5px] font-semibold first:pl-3"
              >
                {c}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {anomalies.map((a) => (
            <TableRow key={a.id} className="border-hairline hover:bg-slate-50/70">
              <TableCell className="px-3 py-3.5">
                <RiskBadge risk={a.risk} />
              </TableCell>
              <TableCell className="text-ink px-3 font-semibold">{a.room}</TableCell>
              <TableCell className="px-3">
                <CardTypeBadge type={a.cardType} />
              </TableCell>
              <TableCell className="text-ink max-w-[130px] px-3 whitespace-normal">
                {a.holder}
              </TableCell>
              <TableCell className="text-ink px-3">{a.accessAt}</TableCell>
              <TableCell className="text-ink max-w-[130px] px-3 whitespace-normal">
                {a.category}
              </TableCell>
              <TableCell className="text-ink-soft w-[200px] max-w-[200px] px-3 py-3.5 text-[13px] leading-[1.45] whitespace-normal">
                {a.shortExplanation}
              </TableCell>
              <TableCell className="px-3">
                <StatusBadge status={a.status} />
              </TableCell>
              <TableCell className="px-3 pr-[18px]">
                <Button
                  asChild
                  variant="outline"
                  className="border-input text-teal hover:text-teal h-[34px] rounded-lg px-3 text-[13.5px] font-semibold shadow-none"
                >
                  <Link href={`/anomalies/${a.id}`}>View details</Link>
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}
