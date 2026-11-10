"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * Wraps each page's content. Next keeps the previous route mounted (hidden) for
 * instant back navigation; when its data is revalidated, streamed content can
 * briefly un-hide. This keeps a page's content hidden whenever its effects are
 * torn down, i.e. whenever it is not the visible route.
 */
export function PageFrame({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) el.hidden = false;
    return () => {
      if (el) el.hidden = true;
    };
  }, []);
  return <div ref={ref}>{children}</div>;
}
