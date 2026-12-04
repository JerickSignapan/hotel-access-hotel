"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeft, X } from "lucide-react";

import { can, type SessionUser } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand-mark";
import { isNavItemActive, navItems, type NavBadges } from "./nav-config";
import { useSidebar } from "./sidebar-context";
import { UserMenu } from "./user-menu";

export function Sidebar({ user, badges }: { user: SessionUser; badges: NavBadges }) {
  const { collapsed, toggleCollapsed, mobileOpen, setMobileOpen } = useSidebar();

  return (
    <>
      {/* Mobile backdrop */}
      <div
        aria-hidden
        onClick={() => setMobileOpen(false)}
        className={cn(
          "fixed inset-0 z-40 bg-slate-950/50 transition-opacity lg:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"
        )}
      />

      <aside
        className={cn(
          "bg-nav text-nav-text fixed inset-y-0 left-0 z-50 flex w-62 flex-col transition-[transform,width] duration-200",
          "lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          collapsed && "lg:w-19"
        )}
      >
        {/* Brand */}
        <div className="border-nav-border mx-3.5 flex h-19.5 items-center gap-3 border-b px-1.5">
          <BrandMark />
          <div className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}>
            <p className="truncate text-[14px] leading-tight font-bold tracking-[0.02em] text-white">
              HOTEL ACCESS AUDIT
            </p>
            <p className="text-nav-muted truncate text-[11.5px] leading-tight">
              AI door access auditing
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="text-nav-muted rounded-md p-1 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="size-5" />
          </button>
        </div>

        <SidebarNav badges={badges} role={user.role} onNavigate={() => setMobileOpen(false)} />

        {/* Footer */}
        <div className="border-nav-border mx-3.5 border-t pt-2.5 pb-3.5">
          <button
            type="button"
            onClick={toggleCollapsed}
            className={cn(
              "text-nav-muted hidden h-10 w-full items-center gap-3 rounded-lg px-3 text-[14px] hover:text-white lg:flex",
              collapsed && "justify-center px-0"
            )}
          >
            <PanelLeft className="size-4.5 shrink-0" strokeWidth={1.75} />
            <span className={cn(collapsed && "lg:hidden")}>
              {collapsed ? "Expand sidebar" : "Collapse sidebar"}
            </span>
          </button>

          <UserMenu user={user} collapsed={collapsed} />
        </div>
      </aside>
    </>
  );
}

function SidebarNav({
  badges,
  role,
  onNavigate,
}: {
  badges: NavBadges;
  role: SessionUser["role"];
  onNavigate: () => void;
}) {
  const pathname = usePathname();
  const { collapsed } = useSidebar();

  return (
    <nav className="scrollbar-thin flex-1 overflow-y-auto px-3.5 py-4.25">
      <ul className="space-y-1.5">
        {navItems.filter((item) => !item.permission || can(role, item.permission)).map((item) => {
          const active = isNavItemActive(item, pathname);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                title={collapsed ? item.label : undefined}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-10.5 items-center gap-3 rounded-lg px-3 text-[15px] font-semibold transition-colors",
                  active
                    ? "bg-nav-active text-white"
                    : "text-nav-text hover:bg-white/5 hover:text-white",
                  collapsed && "lg:justify-center lg:px-0"
                )}
              >
                <Icon
                  className={cn("size-4.5 shrink-0", active && "text-[#3fc1b1]")}
                  strokeWidth={1.75}
                />
                <span className={cn("flex-1 truncate", collapsed && "lg:hidden")}>
                  {item.label}
                </span>
                {item.badge && badges[item.badge] > 0 ? (
                  <span
                    className={cn(
                      "bg-risk-high flex size-5.5 items-center justify-center rounded-full text-[11px] font-bold text-white",
                      collapsed &&
                        "lg:absolute lg:top-0.5 lg:right-1.5 lg:size-4.5 lg:text-[10px]"
                    )}
                  >
                    {badges[item.badge]}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
