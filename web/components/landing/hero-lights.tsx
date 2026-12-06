"use client";

import React, { useEffect, useRef } from "react";

/*
 * Lights behind the hero. Two slow beams drift on their own, and a third
 * follows the pointer, using --px and --py (-0.5 to 0.5) set on the parent.
 */
export function HeroLights() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const panel = ref.current?.parentElement;
    if (!panel || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    let frame = 0;
    const set = (x: number, y: number) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        panel.style.setProperty("--px", (x - 0.5).toFixed(3));
        panel.style.setProperty("--py", (y - 0.5).toFixed(3));
      });
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const box = panel.getBoundingClientRect();
      set(
        (e.clientX - box.left) / box.width,
        (e.clientY - box.top) / box.height,
      );
    };
    const reset = () => set(0.5, 0.5);
    panel.addEventListener("pointermove", move);
    panel.addEventListener("pointerleave", reset);
    return () => {
      cancelAnimationFrame(frame);
      panel.removeEventListener("pointermove", move);
      panel.removeEventListener("pointerleave", reset);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      <div className="hero-beam hero-beam-a" />
      <div className="hero-beam hero-beam-b" />
      <div className="hero-spot" />
    </div>
  );
}
