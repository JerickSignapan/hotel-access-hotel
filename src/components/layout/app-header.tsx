"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, Suspense, type FormEvent } from "react";
import { Bell, Menu, Search } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NativeSelect } from "@/components/ui/native-select";
import { RiskBadge } from "@/components/shared/badges";
import { useHotelLabel, useNotifications } from "./hotel-context";
import { useSidebar } from "./sidebar-context";

export interface Crumb {
  label: string;
  href?: string;
}

interface AppHeaderProps {
  title: string;
  /** Trail after the root "Hotel Access Audit" crumb; last item is the current page. */
  breadcrumbs: Crumb[];
}

export function AppHeader({ title, breadcrumbs }: AppHeaderProps) {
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
        <Suspense fallback={<div className="hidden min-w-0 flex-1 sm:block md:w-81.5 md:flex-none" />}>
          <HeaderSearch />
        </Suspense>

        <NativeSelect
          aria-label="Property"
          wrapperClassName="min-w-0 flex-1 sm:w-61 sm:flex-none"
          className="h-10.5 pl-3.5 pr-7 text-[13.5px] font-semibold"
          defaultValue="current"
          title={hotelLabel}
        >
          <option value="current">{hotelLabel}</option>
        </NativeSelect>

        <NotificationBell />
      </div>
    </header>
  );
}

/** Searches rooms, guests, reservation numbers and anomaly IDs of the current audit. */
function HeaderSearch() {
  const router = useRouter();
  const params = useSearchParams();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    if (q) router.push(`/search?q=${encodeURIComponent(q)}`);
  }

  return (
    <form role="search" onSubmit={submit} className="relative hidden min-w-0 flex-1 sm:block md:w-81.5 md:flex-none">
      <label htmlFor="header-search" className="sr-only">
        Search
      </label>
      <Search className="text-subtle pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
      <input
        id="header-search"
        name="q"
        type="search"
        maxLength={100}
        defaultValue={params.get("q") ?? ""}
        key={params.get("q") ?? ""}
        placeholder="Search rooms, guests, anomaly IDs..."
        className="border-input text-ink placeholder:text-subtle focus-visible:border-ring focus-visible:ring-ring/40 h-10.5 w-full rounded-lg border bg-white pr-3 pl-10 text-[13.5px] outline-none focus-visible:ring-[3px]"
      />
    </form>
  );
}

/** New (unreviewed) findings of the latest audit. */
function NotificationBell() {
  const { count, items } = useNotifications();
  const shown = count > 99 ? "99+" : String(count);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={count ? `Notifications: ${count} new findings` : "Notifications: none"}
          className="border-input text-ink relative flex size-10 shrink-0 items-center justify-center rounded-lg border bg-white hover:bg-slate-50"
        >
          <Bell className="size-4.5" strokeWidth={1.75} />
          {count > 0 && (
            <span className="bg-risk-high absolute -top-2 -right-2 flex h-4.75 min-w-4.75 items-center justify-center rounded-full border-2 border-white px-0.5 text-[10px] font-bold text-white">
              {shown}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-90">
        <DropdownMenuLabel className="text-ink text-[13px]">
          {count ? `${count} new finding${count === 1 ? "" : "s"} to review` : "No new findings"}
        </DropdownMenuLabel>
        {items.length > 0 && <DropdownMenuSeparator />}
        {items.map((n) => (
          <DropdownMenuItem key={n.id} asChild className="cursor-pointer items-start gap-2.5 py-2">
            <Link href={`/anomalies/${n.id}`}>
              <RiskBadge risk={n.risk} />
              <span className="min-w-0">
                <span className="text-ink block text-[13px] font-semibold">
                  Room {n.room} · {n.category}
                </span>
                <span className="text-subtle block text-[12px]">
                  {n.id} · {n.accessAt}
                </span>
              </span>
            </Link>
          </DropdownMenuItem>
        ))}
        {count > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="text-teal cursor-pointer justify-center text-[13px] font-semibold">
              <Link href="/anomalies">
                {count > items.length ? `View all ${count} in Anomaly Reports` : "Open Anomaly Reports"}
              </Link>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
