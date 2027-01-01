"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * A string filter persisted in the URL (shareable, survives reload, works with the palette).
 * Text inputs stay responsive: the local value updates instantly, the URL follows after `debounceMs`.
 */
export function useUrlState(key: string, initial = "", debounceMs = 0): [string, (v: string) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const fromUrl = params.get(key) ?? initial;
  const [local, setLocal] = useState(fromUrl);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastWritten = useRef(fromUrl);

  // Follow external URL changes (palette navigation, back/forward).
  useEffect(() => {
    if (fromUrl !== lastWritten.current) {
      lastWritten.current = fromUrl;
      setLocal(fromUrl);
    }
  }, [fromUrl]);

  const write = useCallback(
    (v: string) => {
      lastWritten.current = v;
      const next = new URLSearchParams(window.location.search);
      if (!v || v === initial) next.delete(key);
      else next.set(key, v);
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [initial, key, pathname, router],
  );

  const set = useCallback(
    (v: string) => {
      setLocal(v);
      clearTimeout(timer.current);
      if (debounceMs) timer.current = setTimeout(() => write(v), debounceMs);
      else write(v);
    },
    [debounceMs, write],
  );

  useEffect(() => () => clearTimeout(timer.current), []);
  return [local, set];
}
