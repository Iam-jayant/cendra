import React from "react";

// The Cendra mark drawn as a field of dots: two halves held apart by the seam.
// Only the upper half is shown, rising from the lower edge of the hero.
const SEAM: ReadonlyArray<readonly [number, number]> = Array.from(
  { length: 201 },
  (_, i) => {
    const t = i / 200;
    const bezier = (a: number, b: number, c: number, d: number) =>
      (1 - t) ** 3 * a +
      3 * (1 - t) ** 2 * t * b +
      3 * (1 - t) * t * t * c +
      t ** 3 * d;
    return [bezier(100, 70, 130, 100), bezier(192, 130, 70, 8)] as const;
  },
);

const seamX = (y: number) =>
  SEAM.reduce((best, p) =>
    Math.abs(p[1] - y) < Math.abs(best[1] - y) ? p : best,
  )[0];

interface Dot {
  x: string;
  y: string;
  r: string;
  o: string;
}

function buildDots() {
  const left: Dot[] = [];
  const right: Dot[] = [];
  for (let y = 8; y <= 104; y += 4.6) {
    const split = seamX(y);
    for (let x = 8; x <= 192; x += 4.6) {
      const distance = Math.hypot(x - 100, y - 100);
      const gap = x - split;
      if (distance > 92 || Math.abs(gap) < 6) continue;
      const side = gap < 0 ? -1 : 1;
      (side < 0 ? left : right).push({
        x: (x + side * 4).toFixed(1),
        y: y.toFixed(1),
        r: (0.4 + 0.95 * Math.max(0, 1 - (distance / 92) ** 3)).toFixed(2),
        o: (0.4 + 0.6 * (1 - distance / 120)).toFixed(2),
      });
    }
  }
  const seam = SEAM.filter((p, i) => i % 5 === 0 && p[1] <= 104);
  return { left, right, seam };
}

const { left, right, seam } = buildDots();

const circles = (dots: Dot[], fill: string) =>
  dots.map((d) => (
    <circle
      key={`${d.x}-${d.y}`}
      cx={d.x}
      cy={d.y}
      r={d.r}
      fill={fill}
      opacity={d.o}
    />
  ));

export function HeroSeam() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 104"
      className="block w-full"
      style={{
        WebkitMaskImage: "linear-gradient(#000 55%, transparent)",
        maskImage: "linear-gradient(#000 55%, transparent)",
      }}
    >
      <g>{circles(left, "#F4F2EE")}</g>
      <g>{circles(right, "#8C8880")}</g>
      {seam.map(([x, y]) => (
        <circle
          key={y}
          cx={x.toFixed(1)}
          cy={y.toFixed(1)}
          r="0.9"
          fill="#D8D4CB"
        />
      ))}
    </svg>
  );
}
