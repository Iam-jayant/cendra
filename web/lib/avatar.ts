/**
 * Collectible-style avatar for a connected wallet.
 *
 * The picture is generated locally from the wallet address, so every wallet
 * gets its own stable character with no image request (keeps the CSP strict).
 * All artwork is original. Traits are picked in a fixed order, so the same
 * address always produces the same avatar.
 */

function fnv1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const INK = "#15131A";

const BACKGROUNDS = [
  "#F6D55C",
  "#F0846A",
  "#4FB6AB",
  "#4A8DC7",
  "#8E6BC4",
  "#7FC48F",
  "#F4A261",
  "#8FD3E0",
  "#B9A8F2",
  "#F2B8C6",
] as const;

const SKINS = ["#F6D2B8", "#E8AE86", "#C98860", "#9A6240", "#6B3F28"] as const;
const HAIRS = [
  "#1B1720",
  "#4A2C1A",
  "#8A5A2B",
  "#D8B15A",
  "#3F5E8C",
  "#B5483A",
] as const;
const OUTFITS = [
  "#16151A",
  "#2F4B7C",
  "#B5483A",
  "#2C6B5F",
  "#5B3E8A",
  "#E8E2D2",
  "#C9892B",
] as const;
const NEON = ["#35E0E0", "#FF4FA3", "#FFB020", "#7CFF6B", "#9B7BFF"] as const;
const GOLD = "#F2B82E";

type Rand = () => number;

function pick<T>(items: readonly T[], rand: Rand): T {
  return items[Math.floor(rand() * items.length)]!;
}

/** Picks an index using weights, so common traits dominate and a few are rare. */
function weighted(weights: readonly number[], rand: Rand): number {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i]!;
    if (r < 0) return i;
  }
  return weights.length - 1;
}

const stroke = (w = 1.6) =>
  `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

function heart(cx: number, cy: number, s: number): string {
  return `M${cx} ${cy + s * 0.95}C${cx - s * 1.7} ${cy - s * 0.1} ${cx - s * 0.8} ${cy - s * 1.35} ${cx} ${cy - s * 0.4}C${cx + s * 0.8} ${cy - s * 1.35} ${cx + s * 1.7} ${cy - s * 0.1} ${cx} ${cy + s * 0.95}Z`;
}

function glint(x: number, y: number, w: number): string {
  return `<path d="M${x} ${y + 3}L${x + w * 0.45} ${y}H${x + w * 0.8}L${x + w * 0.35} ${y + 3}Z" fill="#fff" fill-opacity="0.5"/>`;
}

function sunglasses(style: number, accent: string, rand: Rand): string {
  const lens =
    rand() > 0.5 ? "#1B1720" : pick(["#27324A", "#3B1F2E", "#17352F"], rand);
  switch (style) {
    case 0: // wayfarer
      return (
        `<path d="M18.5 25H30.5L29.6 31.2Q29.2 33.2 27.2 33.2H22Q20 33.2 19.6 31.2Z" fill="${lens}" ${stroke(1.5)}/>` +
        `<path d="M33.5 25H45.5L44.4 31.2Q44 33.2 42 33.2H36.8Q34.8 33.2 34.4 31.2Z" fill="${lens}" ${stroke(1.5)}/>` +
        `<path d="M30.5 26.2Q32 24.8 33.5 26.2" fill="none" ${stroke(1.5)}/>` +
        glint(21, 26, 7) +
        glint(36, 26, 7)
      );
    case 1: // aviator
      return (
        `<path d="M19 25.5H31Q31 34 25 34.2Q19 34 19 25.5Z" fill="${lens}" stroke="${GOLD}" stroke-width="1.7" stroke-linejoin="round"/>` +
        `<path d="M33 25.5H45Q45 34 39 34.2Q33 34 33 25.5Z" fill="${lens}" stroke="${GOLD}" stroke-width="1.7" stroke-linejoin="round"/>` +
        `<path d="M31 26.3Q32 25 33 26.3" fill="none" stroke="${GOLD}" stroke-width="1.5" stroke-linecap="round"/>` +
        glint(21, 27, 6) +
        glint(35, 27, 6)
      );
    case 2: // round
      return (
        `<circle cx="25.5" cy="29.3" r="5.3" fill="${lens}" ${stroke(1.5)}/>` +
        `<circle cx="38.5" cy="29.3" r="5.3" fill="${lens}" ${stroke(1.5)}/>` +
        `<path d="M30.8 28.6Q32 27.4 33.2 28.6" fill="none" ${stroke(1.4)}/>` +
        `<path d="M22.8 27.3Q24 26 25.4 25.9" fill="none" stroke="#fff" stroke-opacity="0.6" stroke-width="1.2" stroke-linecap="round"/>`
      );
    case 3: // visor
      return (
        `<rect x="17.5" y="24.8" width="29" height="8" rx="4" fill="${accent}" ${stroke(1.6)}/>` +
        `<path d="M21 27.2H33" stroke="#fff" stroke-opacity="0.65" stroke-width="1.5" stroke-linecap="round"/>`
      );
    case 4: // pixel, the "deal with it" look
      return (
        `<path d="M18 25H30V28H29V31H25V28H21V31H18Z" fill="${INK}"/>` +
        `<path d="M34 25H46V31H43V28H39V31H35V28H34Z" fill="${INK}"/>` +
        `<rect x="30" y="25" width="4" height="2.4" fill="${INK}"/>` +
        `<rect x="20" y="25.8" width="2.4" height="2" fill="#fff" fill-opacity="0.7"/>` +
        `<rect x="36" y="25.8" width="2.4" height="2" fill="#fff" fill-opacity="0.7"/>`
      );
    default: // heart
      return (
        `<path d="${heart(25.5, 29.2, 5.2)}" fill="#E83E8C" ${stroke(1.5)}/>` +
        `<path d="${heart(38.5, 29.2, 5.2)}" fill="#E83E8C" ${stroke(1.5)}/>` +
        `<path d="M30.5 27.6Q32 26.4 33.5 27.6" fill="none" ${stroke(1.4)}/>` +
        `<path d="M22.5 27Q23.4 26 24.6 26" fill="none" stroke="#fff" stroke-opacity="0.7" stroke-width="1.2" stroke-linecap="round"/>`
      );
  }
}

function bareEyes(style: number, accent: string): string {
  switch (style) {
    case 0:
      return `<circle cx="26" cy="29" r="2.1" fill="${INK}"/><circle cx="38" cy="29" r="2.1" fill="${INK}"/>`;
    case 1: // wide
      return (
        `<circle cx="26" cy="29" r="3.6" fill="#fff" ${stroke(1.3)}/><circle cx="38" cy="29" r="3.6" fill="#fff" ${stroke(1.3)}/>` +
        `<circle cx="26.8" cy="29.4" r="1.7" fill="${INK}"/><circle cx="38.8" cy="29.4" r="1.7" fill="${INK}"/>`
      );
    case 2: // happy
      return `<path d="M23 30Q26 26 29 30" fill="none" ${stroke(1.8)}/><path d="M35 30Q38 26 41 30" fill="none" ${stroke(1.8)}/>`;
    default: // laser
      return (
        `<circle cx="26" cy="29" r="3" fill="${accent}" ${stroke(1.2)}/><circle cx="38" cy="29" r="3" fill="${accent}" ${stroke(1.2)}/>` +
        `<circle cx="26" cy="29" r="1.2" fill="#fff"/><circle cx="38" cy="29" r="1.2" fill="#fff"/>`
      );
  }
}

function mouth(style: number): string {
  switch (style) {
    case 0: // smile
      return `<path d="M27.5 37Q32 41 36.5 37" fill="none" ${stroke(1.7)}/>`;
    case 1: // grin
      return (
        `<path d="M26.5 36H37.5Q37 41.5 32 41.5Q27 41.5 26.5 36Z" fill="#fff" ${stroke(1.5)}/>` +
        `<path d="M32 36V41.4" stroke="${INK}" stroke-width="1" />`
      );
    case 2: // smirk
      return `<path d="M28 38.5Q33 39.5 37.5 36" fill="none" ${stroke(1.7)}/>`;
    case 3: // flat
      return `<path d="M28 38H36" fill="none" ${stroke(1.8)}/>`;
    case 4: // tongue
      return (
        `<path d="M27 36.5Q32 41 37 36.5" fill="none" ${stroke(1.7)}/>` +
        `<path d="M30 39.4Q32 44 34 39.4Z" fill="#F0607A" ${stroke(1.2)}/>`
      );
    default: // gold grill
      return (
        `<path d="M26.5 36H37.5Q37 41.5 32 41.5Q27 41.5 26.5 36Z" fill="${GOLD}" ${stroke(1.5)}/>` +
        `<path d="M32 36V41.4M29.2 36.4V41M34.8 36.4V41" stroke="${INK}" stroke-width="0.8"/>`
      );
  }
}

type HeadKind = "human" | "alien" | "robot" | "nut";

function head(
  kind: HeadKind,
  skin: string,
): { back: string; front: string; ears: string } {
  switch (kind) {
    case "alien":
      return {
        back: "",
        ears: "",
        front:
          `<path d="M32 11C46 11 49 25 45 34C42 41 37 44 32 44C27 44 22 41 19 34C15 25 18 11 32 11Z" fill="#8FD98A" ${stroke(1.8)}/>` +
          `<circle cx="24" cy="21" r="1" fill="#6DB868"/><circle cx="41" cy="19" r="1.2" fill="#6DB868"/>`,
      };
    case "robot":
      return {
        back: `<path d="M32 12V6" ${stroke(1.8)}/><circle cx="32" cy="5" r="2.2" fill="#FF5C5C" ${stroke(1.4)}/>`,
        ears: `<rect x="13" y="25" width="5" height="10" rx="2" fill="#9AA5B4" ${stroke(1.5)}/><rect x="46" y="25" width="5" height="10" rx="2" fill="#9AA5B4" ${stroke(1.5)}/>`,
        front:
          `<rect x="17" y="12" width="30" height="31" rx="7" fill="#C9D2DE" ${stroke(1.8)}/>` +
          `<path d="M17 20H47" stroke="${INK}" stroke-opacity="0.18" stroke-width="1"/><circle cx="21" cy="16" r="1" fill="${INK}" fill-opacity="0.35"/><circle cx="43" cy="16" r="1" fill="${INK}" fill-opacity="0.35"/>`,
      };
    case "nut":
      return {
        back: "",
        ears: "",
        front:
          `<circle cx="32" cy="27.5" r="16.5" fill="#B98254" ${stroke(1.8)}/>` +
          `<path d="M32 11.5C27 18 37 24 32 30C29 34 33 39 32 44" fill="none" stroke="${INK}" stroke-opacity="0.45" stroke-width="1.6" stroke-linecap="round"/>` +
          `<path d="M22 17Q26 14 30 14.2" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="1.6" stroke-linecap="round"/>`,
      };
    default:
      return {
        back: "",
        ears: `<circle cx="17.5" cy="30" r="3.3" fill="${skin}" ${stroke(1.5)}/><circle cx="46.5" cy="30" r="3.3" fill="${skin}" ${stroke(1.5)}/>`,
        front:
          `<rect x="17" y="12.5" width="30" height="31" rx="12" fill="${skin}" ${stroke(1.8)}/>` +
          `<circle cx="22.5" cy="35" r="2.3" fill="#F0607A" fill-opacity="0.22"/><circle cx="41.5" cy="35" r="2.3" fill="#F0607A" fill-opacity="0.22"/>`,
      };
  }
}

function headwear(
  style: number,
  hair: string,
  accent: string,
): { back: string; front: string } {
  switch (style) {
    case 0: // short hair
      return {
        back: "",
        front: `<path d="M17.5 26C15.5 9 48.5 9 46.5 26C43.5 20 38.5 18 32 18.8C25.5 18 20.5 20 17.5 26Z" fill="${hair}" ${stroke(1.7)}/>`,
      };
    case 1: // mohawk
      return {
        back: "",
        front: `<path d="M26.5 15L28 4L31 11L34 2.5L36.5 11L38.5 15Z" fill="${accent}" ${stroke(1.6)}/>`,
      };
    case 2: // afro
      return {
        back: `<circle cx="32" cy="20" r="16" fill="${hair}" ${stroke(1.7)}/>`,
        front: `<path d="M19 24C20 15 44 15 45 24C41 19.5 37 19 32 19.6C27 19 23 19.5 19 24Z" fill="${hair}"/>`,
      };
    case 3: // beanie
      return {
        back: "",
        front:
          `<path d="M16 25C14.5 6 49.5 6 48 25Z" fill="${accent}" ${stroke(1.7)}/>` +
          `<rect x="15" y="21.5" width="34" height="6" rx="3" fill="${accent}" ${stroke(1.7)}/>` +
          `<path d="M20 24.5H44" stroke="${INK}" stroke-opacity="0.28" stroke-width="1.2"/>` +
          `<circle cx="32" cy="8.5" r="3.2" fill="#fff" ${stroke(1.4)}/>`,
      };
    case 4: // cap
      return {
        back: "",
        front:
          `<path d="M16.5 24.5C15.5 8 48.5 8 47.5 24.5Z" fill="${accent}" ${stroke(1.7)}/>` +
          `<path d="M13 25.2H35Q35 28.4 31 28.4H15Q13 28.4 13 25.2Z" fill="${accent}" ${stroke(1.7)}/>` +
          `<circle cx="32" cy="9.8" r="1.4" fill="${INK}" fill-opacity="0.4"/>`,
      };
    case 5: // headphones
      return {
        back: "",
        front:
          `<path d="M15.5 31C12.5 3 51.5 3 48.5 31" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>` +
          `<rect x="12" y="26" width="7" height="12" rx="3" fill="${accent}" ${stroke(1.6)}/><rect x="45" y="26" width="7" height="12" rx="3" fill="${accent}" ${stroke(1.6)}/>`,
      };
    case 6: // crown
      return {
        back: "",
        front: `<path d="M19 17L21 5.5L26.5 11.5L32 3.5L37.5 11.5L43 5.5L45 17Z" fill="${GOLD}" ${stroke(1.6)}/><circle cx="32" cy="9" r="1.3" fill="#E83E4C"/>`,
      };
    default: // bald with a shine
      return {
        back: "",
        front: `<path d="M23 16.5Q27 14 31 14.4" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="1.8" stroke-linecap="round"/>`,
      };
  }
}

function pattern(style: number): string {
  switch (style) {
    case 0: {
      // sunburst
      let rays = "";
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const b = a + Math.PI / 12;
        rays += `<path d="M32 30L${(32 + 60 * Math.cos(a)).toFixed(1)} ${(30 + 60 * Math.sin(a)).toFixed(1)}L${(32 + 60 * Math.cos(b)).toFixed(1)} ${(30 + 60 * Math.sin(b)).toFixed(1)}Z" fill="#fff" fill-opacity="0.13"/>`;
      }
      return rays;
    }
    case 1: // dots
      return Array.from(
        { length: 9 },
        (_, i) =>
          `<circle cx="${8 + (i % 3) * 24}" cy="${10 + Math.floor(i / 3) * 22}" r="2.2" fill="#fff" fill-opacity="0.22"/>`,
      ).join("");
    case 2: // diagonal bands
      return `<path d="M-4 44L44 -4H58L-4 58Z" fill="#fff" fill-opacity="0.12"/><path d="M14 68L68 14V28L28 68Z" fill="#fff" fill-opacity="0.1"/>`;
    default: // soft spotlight
      return `<circle cx="32" cy="30" r="26" fill="#fff" fill-opacity="0.2"/>`;
  }
}

/** Builds the avatar for `seed` as an SVG string (viewBox 64x64). */
export function avatarSvg(seed: string): string {
  const rand = mulberry32(fnv1a(seed));
  const bg = pick(BACKGROUNDS, rand);
  const patternStyle = Math.floor(rand() * 4);
  const kind = (["human", "alien", "robot", "nut"] as const)[
    weighted([62, 14, 14, 10], rand)
  ]!;
  const skin = pick(SKINS, rand);
  const hair = pick(HAIRS, rand);
  const outfit = pick(OUTFITS, rand);
  const accent = pick(NEON, rand);
  const wear = weighted([18, 14, 12, 11, 11, 10, 4, 20], rand);
  const hasShades = rand() < 0.72;
  const shadeStyle = weighted([26, 22, 16, 14, 12, 10], rand);
  const eyeStyle = Math.floor(rand() * 4);
  const mouthStyle = weighted([30, 22, 16, 12, 12, 8], rand);
  const hasChain = rand() < 0.35;
  const hasEarring = rand() < 0.3;

  const h = head(kind, skin);
  const w = headwear(wear, hair, accent);
  const hideEars = wear === 5 || wear === 2;
  const bodyFill = outfit;
  const neckFill =
    kind === "alien"
      ? "#8FD98A"
      : kind === "robot"
        ? "#9AA5B4"
        : kind === "nut"
          ? "#B98254"
          : skin;

  const body =
    `<path d="M7 64C8 50 19 45.5 32 45.5C45 45.5 56 50 57 64Z" fill="${bodyFill}" ${stroke(1.8)}/>` +
    `<path d="M25.5 45.8Q32 52 38.5 45.8" fill="none" stroke="#fff" stroke-opacity="0.3" stroke-width="1.6" stroke-linecap="round"/>`;
  const neck = `<rect x="27" y="40" width="10" height="8" rx="3" fill="${neckFill}" ${stroke(1.6)}/>`;
  const chain = hasChain
    ? `<path d="M23 49Q32 60 41 49" fill="none" stroke="${GOLD}" stroke-width="1.8" stroke-linecap="round"/><circle cx="32" cy="56" r="2.6" fill="${GOLD}" ${stroke(1.2)}/>`
    : "";
  const earring =
    hasEarring && kind === "human" && !hideEars
      ? `<circle cx="17.5" cy="34.6" r="1.9" fill="${GOLD}" ${stroke(1)}/>`
      : "";

  const face = hasShades
    ? sunglasses(shadeStyle, accent, rand)
    : bareEyes(eyeStyle, accent);
  const mouthSvg =
    kind === "robot"
      ? `<rect x="26" y="35.5" width="12" height="5.5" rx="1.5" fill="#fff" ${stroke(1.4)}/><path d="M29 35.5V41M32 35.5V41M35 35.5V41" stroke="${INK}" stroke-width="0.9"/>`
      : mouth(mouthStyle);

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
    `<rect width="64" height="64" fill="${bg}"/>` +
    pattern(patternStyle) +
    h.back +
    w.back +
    body +
    chain +
    neck +
    (hideEars ? "" : h.ears) +
    h.front +
    earring +
    face +
    mouthSvg +
    w.front +
    `</svg>`
  );
}

/** The avatar as a data URI, ready for an <img src>. */
export function avatarDataUri(seed: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(avatarSvg(seed))}`;
}
