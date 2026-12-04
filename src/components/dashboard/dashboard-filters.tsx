"use client";

import { Upload, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Panel } from "@/components/shared/panel";
import { FilterSelect } from "@/components/shared/filter-field";
import { anomalyCategories } from "@/lib/anomaly-query";
import { cn } from "@/lib/utils";

/** Filter bar; each choice is kept in the URL so the server recomputes the dashboard. */
export function DashboardFilters({
  period,
  floors,
  rooms,
}: {
  /** e.g. "Jul 30 – Aug 23, 2026" */
  period: string;
  floors: number[];
  rooms: { room: string; floor: number }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const value = (k: string) => params.get(k) ?? "all";

  function set(key: string, v: string) {
    const next = new URLSearchParams(params.toString());
    if (v === "all") next.delete(key);
    else next.set(key, v);
    // A room from another floor would match nothing.
    if (key === "floor" && v !== "all") {
      const room = next.get("room");
      if (room && rooms.find((r) => r.room === room)?.floor !== Number(v)) next.delete("room");
    }
    const qs = next.toString();
    start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  const floor = value("floor");
  const roomOptions = rooms.filter((r) => floor === "all" || r.floor === Number(floor));
  const filtered = ["floor", "room", "risk", "card", "category"].some((k) => params.has(k));

  return (
    <Panel className={cn("px-4 pt-4.5 pb-3.5 transition-opacity", pending && "opacity-70")}>
      <div className="flex flex-wrap items-end gap-3">
        <FilterSelect
          id="f-date"
          label="Date range"
          className="w-[calc(50%-6px)] sm:w-44"
          value="current"
          options={[{ value: "current", label: period }]}
        />
        <FilterSelect
          id="f-floor"
          label="Floor"
          className="w-[calc(50%-6px)] sm:w-24.5"
          value={floor}
          onValueChange={(v) => set("floor", v)}
          options={[{ value: "all", label: "All floors" }, ...floors.map((f) => ({ value: String(f), label: `Floor ${f}` }))]}
        />
        <FilterSelect
          id="f-room"
          label="Room"
          className="w-[calc(50%-6px)] sm:w-24.5"
          value={value("room")}
          onValueChange={(v) => set("room", v)}
          options={[{ value: "all", label: "All rooms" }, ...roomOptions.map((r) => ({ value: r.room, label: `Room ${r.room}` }))]}
        />
        <FilterSelect
          id="f-risk"
          label="Risk level"
          className="w-[calc(50%-6px)] sm:w-24"
          value={value("risk")}
          onValueChange={(v) => set("risk", v)}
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
          className="w-[calc(50%-6px)] sm:w-31.5"
          value={value("card")}
          onValueChange={(v) => set("card", v)}
          options={[
            { value: "all", label: "All card types" },
            ...["GUEST", "MASTER", "EMERGENCY", "AUTH"].map((c) => ({ value: c, label: c })),
          ]}
        />
        <FilterSelect
          id="f-category"
          label="Anomaly category"
          className="w-[calc(50%-6px)] sm:w-52"
          value={value("category")}
          onValueChange={(v) => set("category", v)}
          options={[{ value: "all", label: "All categories" }, ...anomalyCategories.map((c) => ({ value: c, label: c }))]}
        />
        {filtered && (
          <Button
            variant="ghost"
            onClick={() => start(() => router.replace(pathname, { scroll: false }))}
            className="text-ink-soft h-9.5 gap-1.5 px-2.5 text-[13px]"
          >
            <X className="size-3.5" />
            Clear
          </Button>
        )}
        <Button asChild className="bg-teal hover:bg-teal-hover ml-auto h-10 gap-2 rounded-lg px-4 text-[14.5px] font-semibold">
          <Link href="/upload">
            <Upload className="size-4" strokeWidth={2.25} />
            New audit
          </Link>
        </Button>
      </div>
    </Panel>
  );
}
