"use client";

import { createContext, useContext, type ReactNode } from "react";

/** Hotel/property label from Settings, for the header's property picker. */
const HotelContext = createContext<string>("");

export function HotelProvider({ label, children }: { label: string; children: ReactNode }) {
  return <HotelContext.Provider value={label}>{children}</HotelContext.Provider>;
}

export function useHotelLabel() {
  return useContext(HotelContext);
}
