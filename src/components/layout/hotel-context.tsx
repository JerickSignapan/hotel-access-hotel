"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { NotificationItem } from "@/server/repo";

/** Shared header data: hotel label from Settings and the bell's new findings. */
interface HeaderData {
  label: string;
  notifications: { count: number; items: NotificationItem[] };
}

const HotelContext = createContext<HeaderData>({ label: "", notifications: { count: 0, items: [] } });

export function HotelProvider({
  label,
  notifications,
  children,
}: HeaderData & { children: ReactNode }) {
  return <HotelContext.Provider value={{ label, notifications }}>{children}</HotelContext.Provider>;
}

export function useHotelLabel() {
  return useContext(HotelContext).label;
}

export function useNotifications() {
  return useContext(HotelContext).notifications;
}
