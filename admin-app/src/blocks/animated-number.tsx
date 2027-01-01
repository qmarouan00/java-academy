"use client";

import { useEffect, useRef, useState } from "react";
import { fmtNumber } from "@/core/format";

const DURATION_MS = 450;

/** A number that tweens to its new value (ease-out). Instant when the user prefers reduced motion. */
export function AnimatedNumber({ value, format = fmtNumber }: { value: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reduce ? 0 : DURATION_MS;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = duration ? Math.min(1, (t - t0) / duration) : 1;
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(start + (value - start) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); from.current = value; };
  }, [value]);

  return <span className="animated-number">{format(Number.isInteger(value) ? Math.round(shown) : shown)}</span>;
}
