import {
  CalendarDays,
  DoorClosed,
  Download,
  History,
  KeyRound,
  LayoutDashboard,
  Settings,
  TriangleAlert,
  Upload,
  type LucideIcon,
} from "lucide-react";

/** Live counts shown as sidebar badges (from the database). */
export interface NavBadges {
  newAnomalies: number;
}

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: keyof NavBadges;
}

export const navItems: NavItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Upload & Analyze", href: "/upload", icon: Upload },
  { label: "Access Logs", href: "/access-logs", icon: KeyRound },
  { label: "Anomaly Reports", href: "/anomalies", icon: TriangleAlert, badge: "newAnomalies" },
  { label: "Room Monitoring", href: "/rooms", icon: DoorClosed },
  { label: "Reservations", href: "/reservations", icon: CalendarDays },
  { label: "Audit History", href: "/audit-history", icon: History },
  { label: "Reports & Downloads", href: "/reports", icon: Download },
  { label: "Settings", href: "/settings", icon: Settings },
];

export function isNavItemActive(item: NavItem, pathname: string) {
  if (item.href === "/") return pathname === "/";
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
