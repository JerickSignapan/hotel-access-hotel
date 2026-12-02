import { Upload } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Panel } from "@/components/shared/panel";
import { FilterSelect } from "@/components/shared/filter-field";

const anomalyCategories = [
  "Post-Checkout Access",
  "Vacant Room Access",
  "Repeated Access",
  "Unusual Time Access",
  "Guest Card Usage Review",
  "Staff Access Audit",
  "Unknown / Incomplete Record",
];

export function DashboardFilters() {
  return (
    <Panel className="px-4 pt-[18px] pb-[14px]">
      <div className="flex flex-wrap items-end gap-3">
        <FilterSelect
          id="f-date"
          label="Date range"
          className="w-[calc(50%-6px)] sm:w-[166px]"
          options={[
            { value: "dec1-3", label: "Dec 1 – Dec 3, 2026" },
            { value: "nov28-30", label: "Nov 28 – Nov 30, 2026" },
          ]}
        />
        <FilterSelect
          id="f-floor"
          label="Floor"
          className="w-[calc(50%-6px)] sm:w-[98px]"
          options={[
            { value: "all", label: "All floors" },
            ...[2, 3, 4, 5].map((f) => ({ value: String(f), label: `Floor ${f}` })),
          ]}
        />
        <FilterSelect
          id="f-room"
          label="Room"
          className="w-[calc(50%-6px)] sm:w-[98px]"
          options={[{ value: "all", label: "All rooms" }]}
        />
        <FilterSelect
          id="f-risk"
          label="Risk level"
          className="w-[calc(50%-6px)] sm:w-[96px]"
          options={[
            { value: "all", label: "All levels" },
            { value: "high", label: "High" },
            { value: "medium", label: "Medium" },
            { value: "low", label: "Low" },
          ]}
        />
        <FilterSelect
          id="f-card"
          label="Card type"
          className="w-[calc(50%-6px)] sm:w-[126px]"
          options={[
            { value: "all", label: "All card types" },
            ...["GUEST", "MASTER", "EMERGENCY", "AUTH"].map((c) => ({ value: c, label: c })),
          ]}
        />
        <FilterSelect
          id="f-category"
          label="Anomaly category"
          className="w-[calc(50%-6px)] sm:w-[228px]"
          options={[
            { value: "all", label: "All categories" },
            ...anomalyCategories.map((c) => ({ value: c, label: c })),
          ]}
        />
        <Button
          asChild
          className="bg-teal hover:bg-teal-hover ml-auto h-10 gap-2 rounded-lg px-4 text-[14.5px] font-semibold"
        >
          <Link href="/upload">
            <Upload className="size-4" strokeWidth={2.25} />
            New audit
          </Link>
        </Button>
      </div>
    </Panel>
  );
}
