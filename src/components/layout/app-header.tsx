"use client";

import Link from "next/link";
import { Fragment } from "react";
import { Bell, Menu, Search } from "lucide-react";

import { NativeSelect } from "@/components/ui/native-select";
import { useHotelLabel } from "./hotel-context";
import { useSidebar } from "./sidebar-context";

export interface Crumb {
  label: string;
  href?: string;
}

interface AppHeaderProps {
  title: string;
  /** Trail after the root "Hotel Access Audit" crumb; last item is the current page. */
  breadcrumbs: Crumb[];
  notificationCount?: number;
}

export function AppHeader({ title, breadcrumbs, notificationCount = 4 }: AppHeaderProps) {
  const { setMobileOpen } = useSidebar();
  const hotelLabel = useHotelLabel();
  const trail: Crumb[] = [{ label: "Hotel Access Audit", href: "/" }, ...breadcrumbs];

  return (
    <header className="border-hairline sticky top-0 z-30 flex min-h-20 flex-wrap items-center gap-x-4 gap-y-3 border-b bg-white px-4 py-3 sm:px-7">
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="text-ink -ml-1 rounded-md p-1.5 hover:bg-slate-100 lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="size-5" />
      </button>

      <div className="min-w-0 flex-1">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[12.5px]">
          {trail.map((crumb, i) => {
            const last = i === trail.length - 1;
            return (
              <Fragment key={`${crumb.label}-${i}`}>
                {i > 0 && <span className="text-subtle">/</span>}
                {crumb.href && !last ? (
                  <Link href={crumb.href} className="text-teal hover:underline">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-ink-soft" aria-current={last ? "page" : undefined}>
                    {crumb.label}
                  </span>
                )}
              </Fragment>
            );
          })}
        </nav>
        <h1 className="text-ink mt-0.5 truncate text-[24px] leading-tight font-bold tracking-[-0.01em]">
          {title}
        </h1>
      </div>

      <div className="flex w-full items-center gap-4 md:w-auto">
        <label className="relative hidden min-w-0 flex-1 sm:block md:w-[326px] md:flex-none">
          <span className="sr-only">Search</span>
          <Search className="text-subtle pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
          <input
            type="search"
            placeholder="Search rooms, guests, anomaly IDs..."
            className="border-input text-ink placeholder:text-subtle focus-visible:border-ring focus-visible:ring-ring/40 h-[42px] w-full rounded-lg border bg-white pr-3 pl-10 text-[13.5px] outline-none focus-visible:ring-[3px]"
          />
        </label>

        <NativeSelect
          aria-label="Property"
          wrapperClassName="min-w-0 flex-1 sm:w-[244px] sm:flex-none"
          className="h-[42px] pl-3.5 pr-7 text-[13.5px] font-semibold"
          defaultValue="current"
          title={hotelLabel}
        >
          <option value="current">{hotelLabel}</option>
        </NativeSelect>

        <button
          type="button"
          aria-label={`Notifications (${notificationCount} unread)`}
          className="border-input text-ink relative flex size-10 shrink-0 items-center justify-center rounded-lg border bg-white hover:bg-slate-50"
        >
          <Bell className="size-[18px]" strokeWidth={1.75} />
          {notificationCount > 0 && (
            <span className="bg-risk-high absolute -top-2 -right-2 flex size-[19px] items-center justify-center rounded-full border-2 border-white text-[10px] font-bold text-white">
              {notificationCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
