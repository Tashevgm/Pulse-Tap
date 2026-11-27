"use client";

import { useEffect, useRef, useState } from "react";

const numberFormat = new Intl.NumberFormat("en-GB");

export function UsageCounter({ value }: { value: number }) {
  const element = useRef<HTMLSpanElement>(null);
  // Real totals remain visible in server HTML, without JavaScript and to screen readers.
  const [displayed, setDisplayed] = useState(value);

  useEffect(() => {
    setDisplayed(value);
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (preference.matches || !window.IntersectionObserver) return;
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const progress = Math.min((now - start) / 900, 1);
        setDisplayed(Math.round(value * (1 - (1 - progress) ** 3)));
        if (progress < 1 && !preference.matches) frame = requestAnimationFrame(tick);
        else setDisplayed(value);
      };
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.5 });
    if (element.current) observer.observe(element.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);

  return (
    <span ref={element} className="tabular-nums">
      <span aria-hidden="true">{numberFormat.format(displayed)}+</span>
      <span className="sr-only">{numberFormat.format(value)} or more</span>
    </span>
  );
}
