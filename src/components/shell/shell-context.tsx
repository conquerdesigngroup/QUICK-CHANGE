"use client";

import { createContext, useContext } from "react";

export const ShellContext = createContext<{ collapsed: boolean }>({ collapsed: false });

export function useShell() {
  return useContext(ShellContext);
}
