import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AuditBadge, CardTypeBadge } from "@/components/shared/badges";
import { Panel, PanelHeader } from "@/components/shared/panel";
import { formatLongDateTime } from "@/lib/format";
import type { EvidenceRow } from "@/lib/investigation";
import { cn } from "@/lib/utils";

const th = "text-ink-soft bg-surface-muted sticky top-0 z-10 h-[38px] px-3 text-[12.5px] font-semibold";
const columns = [
  "Open time",
  "Room",
  "Holder",
  "Card type",
  "Issuer",
  "Open way",
  "Record type",
  "Relative to stay",
  "Audit",
];

export function EvidenceTable({ room, rows }: { room: string; rows: EvidenceRow[] }) {
  return (
    <Panel className="overflow-hidden">
      <PanelHeader
        className="px-5 pt-5 pb-4"
        title="Door access evidence"
        subtitle={`Matching doorlock records for Room ${room} · ${rows.length} records`}
      />
      <div className="border-hairline scrollbar-thin max-h-[560px] overflow-auto border-t">
        <table className="w-full text-[13.5px]">
          <TableHeader className="[&_tr]:border-hairline">
            <TableRow className="hover:bg-transparent">
              {columns.map((c) => (
                <TableHead key={c} className={cn(th, c === "Open time" && "pl-3", c === "Audit" && "pr-5")}>
                  {c}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow
                key={r.id}
                className={cn(
                  "border-hairline",
                  r.audit === "flagged" ? "bg-[#fff7f7] hover:bg-[#fff0f0]" : "hover:bg-slate-50/70"
                )}
              >
                <TableCell className="text-ink h-11 px-3 font-semibold">
                  {formatLongDateTime(r.openTime)}
                </TableCell>
                <TableCell className="text-ink px-3">{r.room}</TableCell>
                <TableCell className="text-ink px-3">{r.holder}</TableCell>
                <TableCell className="px-3">
                  <CardTypeBadge type={r.cardType} />
                </TableCell>
                <TableCell className="text-ink px-3">{r.issuer}</TableCell>
                <TableCell className="text-ink px-3">{r.openWay}</TableCell>
                <TableCell className="text-ink px-3">{r.recordType}</TableCell>
                <TableCell className="text-ink px-3">{r.relation}</TableCell>
                <TableCell className="px-3 pr-5">
                  <AuditBadge result={r.audit} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </table>
      </div>
    </Panel>
  );
}
