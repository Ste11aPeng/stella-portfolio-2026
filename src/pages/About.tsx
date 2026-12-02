import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { DOODLE_PARTS, DOODLE_STROKES } from "@/data/doodle-strokes";
import { motion, useAnimate, useInView, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import NameCard, { CARD_H, CARD_W } from "@/components/NameCard";
import { useCopyEmail } from "@/components/SideNav";

import polaroid from "@/assets/about/polaroid.png";
import coffee from "@/assets/about/coffee.png";
import stationery from "@/assets/about/stationery.png";
import homeDecor from "@/assets/about/home-decor.png";
import records from "@/assets/about/records.png";
import plant from "@/assets/about/plant.png";
import gaming from "@/assets/about/gaming.png";
import cats from "@/assets/about/cats.png";
import doodle from "@/assets/about/doodle.png";
import journaling from "@/assets/about/journaling.png";
import journalingStickers from "@/assets/about/journaling-stickers.png";
import matchaBowl from "@/assets/about/matcha-bowl.png";
import matchaWhisk from "@/assets/about/matcha-whisk.png";
import matchaRing from "@/assets/about/matcha-ring.png";
import matcha from "@/assets/about/matcha.png";
import cleaning from "@/assets/about/cleaning.png";

// Palette from the Figma "A collection of curiosities" page.
const INK_MUTED = "#75766e";
const INK_STRONG = "#393b35";
const PERF = "#d3d3cb"; // dashed "perforation" lines, kept subtle

// Homepage-style blur-to-sharp reveal. `gate` holds it back (e.g. until the
// section above has loaded); once open it still waits for scroll-in.
const Reveal = ({
  delay = 0,
  gate = true,
  opacity = 1,
  className,
  style,
  children,
}: {
  delay?: number;
  gate?: boolean;
  opacity?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const from = { opacity: 0, scale: 0.97, filter: "blur(16px)" };
  return (
    <motion.div
      ref={ref}
      className={className}
      style={style}
      initial={from}
      animate={inView && gate ? { opacity, scale: 1, filter: "blur(0px)" } : from}
      transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1], delay }}
    >
      {children}
    </motion.div>
  );
};

// Perforated-paper divider: short dashes, wide gaps.
const Perforation = ({
  vertical = false,
  dash = 2,
  gap = 4,
  weight = 0.7,
  delay = 0,
  className = "",
}: {
  vertical?: boolean;
  dash?: number;
  gap?: number;
  weight?: number;
  delay?: number;
  className?: string;
}) => (
  <Reveal
    delay={delay}
    opacity={Math.min(weight / 0.7, 1)}
    className={className}
    style={{
      [vertical ? "width" : "height"]: "1px",
      backgroundImage: `linear-gradient(${vertical ? "to bottom" : "to right"}, ${PERF} ${dash}px, transparent ${dash}px)`,
      backgroundSize: vertical ? `1px ${dash + gap}px` : `${dash + gap}px 1px`,
      backgroundRepeat: vertical ? "repeat-y" : "repeat-x",
    }}
  />
);

// focus-blur-resolve (animate-text skill, portable spec): whole-block focus
// pull from heavy blur to crisp. Played once on scroll-in rather than looped,
// since this is reading copy, not a rotating headline.
const FOCUS_EASE = [0.22, 1, 0.36, 1] as const;

const FOCUS_FROM = { opacity: 0, y: 14, scale: 1.01, filter: "blur(14px)" };
const FOCUS_TO = { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" };

// `gate` holds the reveal back (e.g. until the section above has loaded);
// once open, the element still waits until it scrolls into view.
const FocusText = ({
  as = "p",
  delay = 0,
  gate = true,
  className,
  style,
  children,
}: {
  as?: "p" | "div";
  delay?: number;
  gate?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) => {
  const ref = useRef<HTMLParagraphElement & HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const Tag = as === "div" ? motion.div : motion.p;
  return (
    <Tag
      ref={ref}
      className={className}
      style={{ transformOrigin: "50% 55%", willChange: "transform, opacity, filter", ...style }}
      initial={FOCUS_FROM}
      animate={inView && gate ? FOCUS_TO : FOCUS_FROM}
      transition={{ duration: 0.76, ease: FOCUS_EASE, delay }}
    >
      {children}
    </Tag>
  );
};

const Label = ({
  children,
  size = 11,
  delay = 0,
  gate,
}: {
  children: ReactNode;
  size?: number;
  delay?: number;
  gate?: boolean;
}) => (
  <FocusText
    delay={delay}
    gate={gate}
    className="font-sans uppercase leading-none"
    style={{ fontSize: size, letterSpacing: size === 11 ? "0.08em" : "0.06em", color: INK_MUTED }}
  >
    {children}
  </FocusText>
);

// Profile columns: labels and bodies each share a top line across columns;
// equal top/bottom padding keeps the tallest column centred between dividers.
const PROFILE_COL = "flex-1 px-6 py-10 flex flex-col gap-10";
const PROFILE_BODY = "flex flex-col";

// A small marker alphabet, one hand-drawn stroke list per letter, so a cheer
// can be written out stroke by stroke, in order, the way a pen would (a font
// can only be wiped on). Letters sit on a 20-unit cap height.
const GLYPHS: Record<string, { w: number; strokes: string[] }> = {
  G: { w: 14, strokes: ["M13 4 C 11 1, 6 0.5, 3 3 C 0 6, 0 14, 3 17.5 C 6 20.5, 11 20, 13 17 L 13 12 L 8.5 12"] },
  O: { w: 13.5, strokes: ["M7 1 C 2 1, 0 6, 0.5 11 C 1 17, 4 20, 7.5 19.5 C 11.5 19, 13.5 14, 13 9 C 12.5 4, 10 1, 6 1.5"] },
  D: { w: 13, strokes: ["M1 1 L 1 19.5", "M1 1 C 9 0, 13 5, 13 10.5 C 13 16, 9 20, 1 19.5"] },
  A: { w: 13, strokes: ["M0.5 19.5 L 6.5 0.5 L 12.5 19.5", "M3 12.5 L 10 12.5"] },
  W: { w: 16, strokes: ["M0 1 L 3.5 19.5 L 8 7 L 12.5 19.5 L 16 1"] },
  S: { w: 12, strokes: ["M11.5 3.5 C 10 1, 6 0.5, 3.5 1.5 C 0.5 3, 0.5 7.5, 4 9.5 L 8 11 C 12 12.5, 12.5 17, 9.5 19 C 6.5 21, 2 20, 0.5 17"] },
  B: { w: 13, strokes: ["M1 1 L 1 19.5", "M1 1 C 7 0.5, 11 2, 11 5.5 C 11 9, 7 10, 1 10", "M1 10 C 8 9.5, 12.5 11.5, 12.5 15 C 12.5 19, 8 20, 1 19.5"] },
  L: { w: 11, strokes: ["M1 0.5 L 1 19.5 L 11 19.5"] },
  U: { w: 13.5, strokes: ["M1 0.5 L 1 13 C 1 18, 4 20, 7 20 C 10 20, 12.5 18, 12.5 13 L 12.5 0.5"] },
  E: { w: 12, strokes: ["M11 1 L 1 1 L 1 19.5 L 11.5 19.5", "M1 10 L 9 10"] },
  "!": { w: 3.5, strokes: ["M2 0.5 L 1.6 13.5", "M1.5 18.8 L 1.6 19.3"] },
};
const GLYPH_GAP = 3.2;
const SPACE = 6;
// a little unevenness from letter to letter, as a hand would leave it
const WOBBLE = [
  { y: 0, r: -2 }, { y: -0.6, r: 1.5 }, { y: 0.5, r: -1 }, { y: -0.3, r: 2 }, { y: 0.6, r: -1.5 }, { y: -0.5, r: 1 },
];
const PEN_SPEED = 380; // units a second
const PEN_LIFT = 0.04; // seconds between strokes

// Writes `text` (from GLYPHS) in marker. On its parent's hover (group/school)
// the strokes draw one after another; on the way out it fades and resets.
const MarkerWord = ({ text, color, className = "", style }: { text: string; color: string; className?: string; style?: CSSProperties }) => {
  const ref = useRef<SVGSVGElement>(null);
  // lay the letters out in a row
  const { letters, width } = useMemo(() => {
    let x = 1.5;
    const letters: { ch: string; x: number; i: number }[] = [];
    [...text.toUpperCase()].forEach((ch, i) => {
      if (ch === " ") {
        x += SPACE;
        return;
      }
      const g = GLYPHS[ch];
      if (!g) return;
      letters.push({ ch, x, i });
      x += g.w + GLYPH_GAP;
    });
    return { letters, width: x - GLYPH_GAP + 1.5 };
  }, [text]);
  // once laid out, time each stroke by its own length, in writing order
  useEffect(() => {
    const paths = ref.current?.querySelectorAll<SVGPathElement>("path");
    if (!paths) return;
    let t = 0;
    paths.forEach((p) => {
      const dur = Math.max(p.getTotalLength() / PEN_SPEED, 0.05);
      p.style.setProperty("--d", `${t.toFixed(3)}s`);
      p.style.setProperty("--t", `${dur.toFixed(3)}s`);
      t += dur + PEN_LIFT;
    });
  }, [letters]);
  const H = 24; // the viewBox height: the 20-unit letters, with room for the wobble
  const scale = 0.9; // px per unit
  return (
    <svg
      ref={ref}
      aria-hidden="true"
      className={`marker-word ${className}`}
      width={width * scale}
      height={H * scale}
      viewBox={`0 -2 ${width} ${H}`}
      fill="none"
      stroke={color}
      strokeWidth={4.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ overflow: "visible", filter: "url(#marker)", ...style }}
    >
      {letters.map(({ ch, x, i }) => {
        const w = WOBBLE[i % WOBBLE.length];
        const g = GLYPHS[ch];
        return (
          <g key={i} transform={`translate(${x} ${w.y}) rotate(${w.r} ${g.w / 2} 10)`}>
            {g.strokes.map((d, k) => (
              <path key={k} d={d} pathLength={1} />
            ))}
          </g>
        );
      })}
    </svg>
  );
};

// `cheer`: a little easter egg, a cheer in the school's colour that writes
// itself out in marker, stroke by stroke, over the end of the name while the
// entry is hovered. (The ink's uneven edge is the #marker filter, defined once on the page.)
const Entry = ({
  title,
  detail,
  delay = 0,
  cheer,
}: {
  title: string;
  detail: string;
  delay?: number;
  cheer?: { text: string; color: string; tilt: number };
}) => (
  // hovering anywhere on the entry (the name or the degree line) writes the cheer
  <FocusText as="div" delay={delay} className={`flex flex-col gap-1.5 ${cheer ? "group/school w-fit cursor-default" : ""}`}>
    <p className={`text-[14px] leading-normal ${cheer ? "relative w-fit" : ""}`} style={{ color: INK_STRONG }}>
      {title}
      {cheer && (
        <MarkerWord
          text={cheer.text}
          color={cheer.color}
          className="pointer-events-none absolute -right-4 bottom-[30%]"
          style={{ rotate: `${cheer.tilt}deg` }}
        />
      )}
    </p>
    <p className="text-[14px] leading-[1.6]" style={{ color: INK_MUTED }}>
      {detail}
    </p>
  </FocusText>
);

type Interest = {
  label: string;
  // One-liner shown beside the cursor on hover.
  tease: string;
  src: string;
  alt: string;
  w: number;
  h: number;
  rotate?: number;
  // Draws Stella's cat sketch stroke by stroke above the object on hover.
  doodle?: boolean;
  // Matcha is cropped inside a taller box in the design.
  crop?: { box: [number, number]; img: CSSProperties };
  // Transparent clip that crossfades in over the image on hover. It's been
  // scaled/offset to sit on the image's silhouette, so the swap barely shows.
  // One-shot sound on hover, trimmed to end with the animation. `delay` (s)
  // syncs a key moment, e.g. the can's crack to the lid popping.
  sound?: { src: string; delay?: number; volume?: number };
  // The cell's bottom-right corner peels up like paper on hover.
  curl?: boolean;
  // Extra rotation (deg) added on hover, e.g. the Polaroid tipping right.
  hoverRotate?: number;
  // Layered hover: `mover` lifts by `dy` px, `reveal` fades in underneath,
  // `base` stays put. The layers recombine into `src` exactly at rest.
  lift?: { mover: string; base: string; reveal: string; dy: number };
  // Still image that crossfades in on hover, aligned to sit exactly on `src`.
  hoverSrc?: string;
  // `loop: false` plays once and holds the last frame (e.g. a lamp that ends lit).
  video?: { webm: string; mov: string; loop?: boolean };
};

const interests: Interest[] = [
  { label: "Polaroid", tease: "Way too many Polaroid cameras. Hundreds of photos.", src: polaroid, alt: "A polaroid photo of Stella", w: 122.74, h: 111.44, rotate: 1.66, hoverRotate: 2.6 },
  { label: "coffee", tease: "The good ideas show up around cup two.", src: coffee, alt: "A ceramic coffee mug", w: 107.32, h: 107.32, video: { webm: "/videos/coffee-alpha.webm", mov: "/videos/coffee-alpha.mov" } },
  { label: "stationery", tease: "Can't walk past a stationery store. I've tried.", src: stationery, alt: "Scissors, a bulldog clip and an eraser", w: 118.21, h: 107.32, curl: true, sound: { src: "/sounds/hover-paper.mp3", volume: 0.45 } },
  { label: "home decor", tease: "Forever scrolling home decor TikToks.", src: homeDecor, alt: "A round clay globe lamp", w: 108.88, h: 107.32, video: { webm: "/videos/home-decor-alpha.webm", mov: "/videos/home-decor-alpha.mov", loop: false } },
  { label: "R&B and jazz music", tease: "Headphones are basically my second organ.", src: records, alt: "A record in an illustrated sleeve", w: 119.76, h: 107.32, video: { webm: "/videos/records-alpha.webm", mov: "/videos/records-alpha.mov", loop: false } },
  { label: "growing things", tease: "Keeping a few plants alive. Mostly.", src: plant, alt: "A potted plant", w: 102.65, h: 107.32, sound: { src: "/sounds/hover-birds.mp3", volume: 0.45 }, video: { webm: "/videos/plant-alpha.webm", mov: "/videos/plant-alpha.mov", loop: false } },
  { label: "gaming", tease: "Nintendo hours don't count, right?", src: gaming, alt: "A game controller", w: 124.43, h: 107.32, video: { webm: "/videos/gaming-alpha.webm", mov: "/videos/gaming-alpha.mov" } },
  { label: "(my) Cat", tease: "Iggy, my tuxedo cat. Ask me for pics.", src: cats, alt: "A small cat food tin", w: 118.21, h: 107.32, sound: { src: "/sounds/hover-can-open.mp3", delay: 1.05, volume: 0.5 }, video: { webm: "/videos/cat-alpha.webm", mov: "/videos/cat-alpha.mov", loop: false } },
  { label: "doodle", tease: "My meeting notes are mostly doodles.", src: doodle, alt: "A pencil", w: 111.99, h: 107.32, doodle: true, sound: { src: "/sounds/hover-pencil.mp3", volume: 0.45 } },
  { label: "journaling", tease: "Writing it down is how I think.", src: journaling, hoverSrc: journalingStickers, alt: "A cloth-bound journal", w: 104.21, h: 107.32 },
  {
    label: "matcha", tease: "Matcha over coffee. Don't tell the mug.",
    src: matcha,
    alt: "A bowl of whisked matcha with a bamboo whisk",
    w: 120,
    h: 130,
    lift: { mover: matchaBowl, base: matchaWhisk, reveal: matchaRing, dy: 5 },
    crop: {
      box: [120, 130],
      img: { position: "absolute", width: "131.43%", height: "121.05%", left: "-19.29%", top: "-10.24%", maxWidth: "none" },
    },
  },
  { label: "cleaning", tease: "Sunday is reset day. No exceptions.", src: cleaning, alt: "A spray bottle beside a folded cloth", w: 118.21, h: 107.32, sound: { src: "/sounds/hover-spray.mp3", delay: 1.12, volume: 0.45 }, video: { webm: "/videos/cleaning-alpha.webm", mov: "/videos/cleaning-alpha.mov" } },
];

// Hovering an object softly blurs the rest of the grid and shows a teaser
// line that trails the cursor (eased like the homepage card hint).
// The collection waits for the profile copy above to resolve first, matching
// the homepage's avatar → cards rhythm.
const COLLECTION_DELAY_MS = 1000;
const COLUMN_STAGGER = 0.18;

// Safari only renders alpha from HEVC (.mov); Chrome/Firefox use VP9 WebM.
// Chrome on macOS can decode HEVC but drops its alpha, so pick by engine.
const prefersHevcAlpha = () => {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox|Android/.test(ua);
};

// Image at rest; on hover it crossfades to the clip and only the clip shows
// (the image underneath would double up with anything that moves or grows).
// The swap waits for the clip's first painted frame so there's never a gap.
const ObjectClip = ({ item, playing }: { item: Interest; playing: boolean }) => {
  const video = item.video!;
  const ref = useRef<HTMLVideoElement>(null);
  const [src] = useState(() => (prefersHevcAlpha() ? video.mov : video.webm));
  const [showing, setShowing] = useState(false);
  const wantPlay = useRef(false);

  useEffect(() => {
    const v = ref.current;
    wantPlay.current = playing;
    if (!v) return;
    if (playing) {
      v.currentTime = 0;
      void v.play().catch(() => {});
    } else {
      setShowing(false);
      v.pause();
    }
  }, [playing]);

  return (
    <div className="relative shrink-0" style={{ width: item.w, height: item.h }}>
      <img
        src={item.src}
        alt={item.alt}
        loading="lazy"
        className="w-full h-full object-contain transition-opacity duration-300 ease-out"
        style={{ opacity: showing ? 0 : 1 }}
      />
      <video
        ref={ref}
        src={src}
        muted
        loop={video.loop ?? true}
        playsInline
        preload="auto"
        aria-hidden="true"
        onPlaying={() => {
          if (wantPlay.current) setShowing(true);
        }}
        className="absolute inset-0 w-full h-full object-contain pointer-events-none transition-opacity duration-300 ease-out"
        style={{ opacity: showing ? 1 : 0 }}
      />
    </div>
  );
};

// Matcha bowl pick-up: a small press (grip), lift with a slight backward tilt
// that overshoots, settle, then a gentle float while hovered. The ring blooms
// in underneath once the bowl has cleared it; leaving sets the bowl down.
const LiftLayers = ({ item, playing }: { item: Interest; playing: boolean }) => {
  const lift = item.lift!;
  const crop = item.crop!;
  const [scope, animate] = useAnimate();
  const reduce = useReducedMotion();

  useEffect(() => {
    const root = scope.current as HTMLElement | null;
    if (!root) return;
    const bowl = root.querySelector("[data-mover]") as HTMLElement;
    const ring = root.querySelector("[data-reveal]") as HTMLElement;
    const dy = lift.dy;
    let cancelled = false;
    let float: { stop: () => void } | undefined;

    if (playing) {
      if (reduce) {
        animate(bowl, { y: -dy }, { duration: 0.3 });
        animate(ring, { opacity: 1 }, { duration: 0.3 });
      } else {
        const up = animate(
          bowl,
          {
            y: [0, 1.2, -dy - 2.2, -dy + 0.5, -dy],
            rotate: [0, 0.3, -1.4, -0.3, -0.6],
            scaleY: [1, 0.985, 1.012, 0.997, 1],
          },
          { duration: 1.05, times: [0, 0.14, 0.52, 0.78, 1], ease: [0.33, 0, 0.2, 1] }
        );
        animate(ring, { opacity: [0, 1], scale: [0.94, 1] }, { delay: 0.34, duration: 0.8, ease: [0.22, 1, 0.36, 1] });
        up.then(() => {
          if (cancelled) return;
          float = animate(
            bowl,
            { y: [-dy, -dy - 1.1, -dy], rotate: [-0.6, -0.9, -0.6] },
            { duration: 3, repeat: Infinity, ease: "easeInOut" }
          );
        });
      }
    } else {
      animate(bowl, { y: 0, rotate: 0, scaleY: 1 }, { duration: reduce ? 0.2 : 0.6, ease: [0.4, 0, 0.2, 1] });
      animate(ring, { opacity: 0, scale: 0.97 }, { duration: 0.35, ease: "easeOut" });
    }
    return () => {
      cancelled = true;
      float?.stop();
    };
  }, [playing, reduce, animate, scope, lift.dy]);

  return (
    <div ref={scope} className="relative shrink-0 overflow-hidden" style={{ width: item.w, height: item.h }}>
      <img
        data-reveal
        src={lift.reveal}
        alt=""
        aria-hidden="true"
        loading="lazy"
        style={{ ...crop.img, opacity: 0, transformOrigin: "54% 64%" }}
      />
      <img src={lift.base} alt="" aria-hidden="true" loading="lazy" style={crop.img} />
      <img
        data-mover
        src={lift.mover}
        alt={item.alt}
        loading="lazy"
        style={{ ...crop.img, transformOrigin: "49% 63.5%", willChange: "transform" }}
      />
    </div>
  );
};

const ObjectImage = ({
  item,
  delay,
  gate,
  playing = false,
}: {
  item: Interest;
  delay: number;
  gate: boolean;
  playing?: boolean;
}) => (
  <Reveal
    delay={delay}
    gate={gate}
    className="flex items-center justify-center w-[161.76px] h-[110.43px] overflow-hidden shrink-0"
  >
    {item.crop && item.lift ? (
      <LiftLayers item={item} playing={playing} />
    ) : item.crop ? (
      <div className="relative shrink-0 overflow-hidden" style={{ width: item.w, height: item.h }}>
        <img src={item.src} alt={item.alt} loading="lazy" style={item.crop.img} />
      </div>
    ) : item.hoverSrc ? (
      <div className="relative shrink-0" style={{ width: item.w, height: item.h }}>
        <img
          src={item.src}
          alt={item.alt}
          loading="lazy"
          className="w-full h-full object-contain transition-opacity duration-300 ease-out"
          style={{ opacity: playing ? 0 : 1 }}
        />
        <img
          src={item.hoverSrc}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 w-full h-full object-contain pointer-events-none transition-opacity duration-300 ease-out"
          style={{ opacity: playing ? 1 : 0 }}
        />
      </div>
    ) : item.video ? (
      <ObjectClip item={item} playing={playing} />
    ) : (
      <img
        src={item.src}
        alt={item.alt}
        loading="lazy"
        className="shrink-0 object-contain transition-transform duration-700 ease-[cubic-bezier(0.34,1.45,0.64,1)]"
        style={{
          width: item.w,
          height: item.h,
          transform: item.rotate
            ? `rotate(${item.rotate + (playing && item.hoverRotate ? item.hoverRotate : 0)}deg)`
            : undefined,
        }}
      />
    )}
  </Reveal>
);

// Pencil sketch that draws itself on hover: the cat to the left of the pencil,
// the lettering in the bottom-right corner. Each new hover remounts the
// strokes (via `run`) so the drawing starts over; leaving just fades it out.
const DOODLE_PLACEMENT = [
  "left-[10px] top-[56px] w-[70px]",
  "left-[133px] top-[126px] w-[62px]",
];

const PencilDoodle = ({ active }: { active: boolean }) => {
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (active) setRun((r) => r + 1);
  }, [active]);

  return (
    <>
      {DOODLE_PARTS.map((part, pi) => (
        <svg
          key={pi}
          viewBox={part.viewBox}
          aria-hidden="true"
          className={`absolute ${DOODLE_PLACEMENT[pi]} overflow-visible pointer-events-none transition-opacity duration-300 ease-out`}
          style={{ opacity: active ? 1 : 0 }}
        >
          <defs>
            {/* Graphite: a little wobble plus grainy opacity along the line. */}
            <filter id={`pencil-grain-${pi}`} x="-5%" y="-10%" width="110%" height="120%">
              <feTurbulence type="fractalNoise" baseFrequency="0.4" numOctaves="2" seed="7" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="5" xChannelSelector="R" yChannelSelector="G" result="rough" />
              <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.7" result="grain" />
              <feComposite in="rough" in2="grain" operator="in" />
            </filter>
          </defs>
          {run > 0 && (
            <g
              key={run}
              filter={`url(#pencil-grain-${pi})`}
              fill="none"
              stroke="#4a4944"
              strokeWidth={6}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {DOODLE_STROKES.slice(part.from, part.to).map((s, i) => (
                <path
                  key={i}
                  d={s.d}
                  pathLength={1}
                  strokeDasharray="1 1"
                  strokeDashoffset={1}
                  className="pencil-stroke"
                  style={{ animation: `pencil-draw ${s.dur}s linear ${s.delay}s forwards` }}
                />
              ))}
            </g>
          )}
        </svg>
      ))}
    </>
  );
};

// Page curl for a grid cell's bottom-right corner. The crease runs corner to
// corner; the flap curls back with slightly bowed edges and cylindrical
// shading, casts a soft shadow on the page, and the spot it lifted from is
// shaded toward the crease. It peels up with a plain ease-out (no bounce)
// and lays back flat on leave.
const CURL_SIZE = 38;
const PageCurl = ({ active }: { active: boolean }) => {
  const reduce = useReducedMotion();
  return (
    <motion.div
      aria-hidden="true"
      className="absolute right-0 bottom-0 pointer-events-none"
      initial={false}
      animate={{ width: active ? CURL_SIZE : 0, height: active ? CURL_SIZE : 0 }}
      transition={
        reduce
          ? { duration: 0.2 }
          : active
            ? { duration: 0.55, ease: [0.22, 1, 0.36, 1] }
            : { duration: 0.4, ease: [0.4, 0, 0.2, 1] }
      }
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
        <defs>
          <linearGradient id="curl-under" x1="100%" y1="100%" x2="50%" y2="50%">
            <stop offset="0%" stopColor="#dedcd5" />
            <stop offset="100%" stopColor="#c9c7bf" />
          </linearGradient>
          {/* cylindrical shading across the flap: bright at the crease, deeper at the curled tip */}
          <linearGradient id="curl-flap" x1="50%" y1="50%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#fdfcfa" />
            <stop offset="35%" stopColor="#f6f5f1" />
            <stop offset="75%" stopColor="#e9e7e1" />
            <stop offset="100%" stopColor="#dedcd5" />
          </linearGradient>
          <filter id="curl-shadow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>
        {/* the spot the corner lifted from (also hides the cell's dashed edges) */}
        <path d="M100 0 L100 100 L0 100 Z" fill="url(#curl-under)" />
        {/* soft shadow the flap casts onto the page */}
        <path d="M100 0 Q 46 10 10 10 Q 10 46 0 100 Z" fill="rgba(60,58,50,0.22)" filter="url(#curl-shadow)" transform="translate(-4 -4)" />
        {/* the curled flap */}
        <path d="M100 0 Q 46 8 7 7 Q 8 46 0 100 Z" fill="url(#curl-flap)" />
        {/* fine edge + crease highlight */}
        <path d="M100 0 Q 46 8 7 7 Q 8 46 0 100" fill="none" stroke="rgba(120,118,110,0.18)" strokeWidth="0.8" vectorEffect="non-scaling-stroke" />
        <path d="M100 0 L0 100" fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="0.8" vectorEffect="non-scaling-stroke" />
      </svg>
    </motion.div>
  );
};

// Hover sounds: one cached <audio> per file, preloaded when the grid appears.
const hoverAudio: Record<string, HTMLAudioElement> = {};
const getHoverAudio = (src: string) => {
  if (!hoverAudio[src]) {
    const a = new Audio(src);
    a.preload = "auto";
    hoverAudio[src] = a;
  }
  return hoverAudio[src];
};
const fadeOutAudio = (a: HTMLAudioElement) => {
  const from = a.volume;
  const t0 = performance.now();
  const step = () => {
    const k = Math.min((performance.now() - t0) / 120, 1);
    a.volume = from * (1 - k);
    if (k < 1) requestAnimationFrame(step);
    else a.pause();
  };
  requestAnimationFrame(step);
};

const ObjectGrid = () => {
  const [active, setActive] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setReady(true), COLLECTION_DELAY_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!ready) return;
    interests.forEach((it) => it.sound && getHoverAudio(it.sound.src).load());
  }, [ready]);

  // Play the hovered object's sound once; it's cut to end with its animation,
  // so it stops by itself. Leaving early fades it out.
  useEffect(() => {
    const snd = active !== null ? interests[active].sound : undefined;
    if (!snd) return;
    const audio = getHoverAudio(snd.src);
    const timer = window.setTimeout(() => {
      audio.pause();
      audio.currentTime = 0;
      audio.volume = snd.volume ?? 0.7;
      void audio.play().catch(() => {});
    }, (snd.delay ?? 0) * 1000);
    return () => {
      window.clearTimeout(timer);
      if (!audio.paused) fadeOutAudio(audio);
    };
  }, [active]);
  const hintRef = useRef<HTMLDivElement>(null);
  const pos = useRef({ x: 0, y: 0 });
  const target = useRef({ x: 0, y: 0 });
  const raf = useRef<number>();

  useEffect(() => {
    if (active === null) return;
    const tick = () => {
      pos.current.x += (target.current.x - pos.current.x) * 0.16;
      pos.current.y += (target.current.y - pos.current.y) * 0.16;
      const el = hintRef.current;
      if (el) {
        // Flip to the left of the cursor near the right edge of the viewport.
        const flip = pos.current.x + 16 + el.offsetWidth > window.innerWidth - 12;
        const x = flip ? pos.current.x - 12 - el.offsetWidth : pos.current.x + 16;
        el.style.transform = `translate3d(${x}px, ${pos.current.y + 18}px, 0)`;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [active]);

  const onMove = (e: React.MouseEvent) => {
    target.current = { x: e.clientX, y: e.clientY };
  };

  const onEnter = (i: number) => (e: React.MouseEvent) => {
    if (active === null) pos.current = { x: e.clientX, y: e.clientY };
    target.current = { x: e.clientX, y: e.clientY };
    setActive(i);
  };

  return (
    <>
      {/* px-6 lines the heading up with the profile column labels above. */}
      <div className="px-6">
        <Label size={10} gate={ready}>
          A few interests, in objects
        </Label>
      </div>
      <div className="mt-10 max-w-[871px] mx-auto overflow-hidden">
        <div
          className="group/objects grid grid-cols-2 md:grid-cols-4 w-[calc(100%+1px)] mb-[-1px]"
          onMouseMove={onMove}
          onMouseLeave={() => setActive(null)}
        >
          {interests.map((item, i) => (
            <div
              key={item.label}
              className="group/object relative h-[191.31px]"
              onMouseEnter={onEnter(i)}
            >
              {/* This cell's right and bottom grid lines. The last row has no
                  bottom line (2 columns on mobile, 4 from md up). */}
              <Reveal
                gate={ready}
                className={`absolute inset-0 pointer-events-none ${
                  i >= interests.length - 2 ? "hidden" : i >= interests.length - 4 ? "md:hidden" : ""
                }`}
                style={{
                  backgroundImage: `linear-gradient(to right, ${PERF} 2.33px, transparent 2.33px)`,
                  backgroundSize: "5.44px 1px",
                  backgroundPosition: "left bottom",
                  backgroundRepeat: "repeat-x",
                }}
              />
              <Reveal
                gate={ready}
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundImage: `linear-gradient(to bottom, ${PERF} 2.33px, transparent 2.33px)`,
                  backgroundSize: "1px 5.44px",
                  backgroundPosition: "right top",
                  backgroundRepeat: "repeat-y",
                }}
              />
              <div className="h-full flex flex-col items-center gap-[10.11px] pt-[37.33px] pb-[17.11px] transition-[filter,opacity] duration-500 ease-out group-hover/objects:opacity-50 group-hover/objects:blur-[1.5px] group-hover/object:!opacity-100 group-hover/object:!blur-0">
                <FocusText
                  as="div"
                  gate={ready}
                  delay={0.3 + (i % 4) * COLUMN_STAGGER}
                  className="absolute left-0 top-0 w-[33.1px] pt-2 text-center leading-none tabular-nums"
                  style={{ fontSize: 6.05, color: INK_MUTED }}
                >
                  {String(i + 1).padStart(2, "0")}
                </FocusText>
                <ObjectImage item={item} gate={ready} delay={(i % 4) * COLUMN_STAGGER} playing={active === i} />
                {item.doodle && <PencilDoodle active={active === i} />}
                {item.curl && <PageCurl active={active === i} />}
                <FocusText
                  gate={ready}
                  delay={0.35 + (i % 4) * COLUMN_STAGGER}
                  className="text-[9.33px] leading-normal whitespace-nowrap"
                  style={{ color: INK_MUTED }}
                >
                  {item.label}
                </FocusText>
              </div>
            </div>
          ))}
        </div>

        {createPortal(
          <div
            ref={hintRef}
            aria-hidden="true"
            className="fixed left-0 top-0 z-[60] pointer-events-none transition-[opacity,filter] duration-300 ease-out"
            style={{
              opacity: active === null ? 0 : 1,
              filter: active === null ? "blur(6px)" : "blur(0px)",
              willChange: "transform",
            }}
          >
            {active !== null && (
              <motion.p
                key={active}
                initial={{ opacity: 0, filter: "blur(6px)" }}
                animate={{ opacity: 1, filter: "blur(0px)" }}
                transition={{ duration: 0.35, ease: FOCUS_EASE }}
                className="whitespace-nowrap rounded-[0_10px_10px_10px] px-2.5 py-1.5 text-[12px] leading-snug shadow-[0_6px_20px_-8px_rgba(0,0,0,0.18)]"
                style={{ background: "#fff", color: INK_STRONG }}
              >
                {interests[active].tease}
              </motion.p>
            )}
          </div>,
          document.body
        )}
      </div>
    </>
  );
};

// The 粲 name card closes the page: up to 576px wide (centred under the
// 871px object grid), in the header card's proportions, with text at the same
// sizes as the rest of the page. Resolves once it is well into view.
const NAME_CARD_MAX_W = 288; // half its first size
const TILT_DEG = 9; // at the card's edges
const NameCardSection = () => {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const [avail, setAvail] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setAvail(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const width = Math.min(NAME_CARD_MAX_W, avail);
  // same proportions as the original hover card, with its own small text sizes
  const height = Math.round((width * CARD_H) / CARD_W);
  const scale = Math.max(1, width / CARD_W);

  // A gentle tilt toward the pointer, as if the card were held up to it.
  const reduce = useReducedMotion();
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const spring = { stiffness: 140, damping: 20, mass: 0.6 };
  const rotateX = useSpring(rx, spring);
  const rotateY = useSpring(ry, spring);
  const tilt = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5; // -0.5 … 0.5
    const y = (e.clientY - r.top) / r.height - 0.5;
    // the edge under the pointer lifts toward it
    ry.set(-x * TILT_DEG * 2);
    rx.set(y * TILT_DEG * 2);
  };
  const settle = () => {
    rx.set(0);
    ry.set(0);
  };

  return (
    <div ref={ref} className="w-full mx-auto flex justify-center" style={{ maxWidth: NAME_CARD_MAX_W, perspective: 1000 }}>
      {width > 0 && (
        <motion.div onPointerMove={tilt} onPointerLeave={settle} style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}>
          <NameCard shown={inView} width={width} height={height} scale={scale} type="mini" radius={8} shadow={0.55} />
        </motion.div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------------ */

// The about page's body. The homepage shows it in its right-hand panel at
// /about (`inPanel`: no centring or side padding of its own, the panel
// provides them).
// The sign-off at the end of the intro: clicking "Reach out :D" copies the
// email address, and "copied!" is scribbled over it in marker.
const ReachOut = () => {
  const [copied, copy] = useCopyEmail();
  return (
    <button
      type="button"
      onClick={copy}
      className="relative inline whitespace-nowrap text-left"
      aria-label={copied ? "Email address copied" : "Reach out: copy Stella's email address"}
    >
      Reach out :D
      {copied && (
        <span
          aria-hidden="true"
          className="marker-write pointer-events-none absolute left-[62%] bottom-[70%] -rotate-[6deg] whitespace-nowrap"
          style={{ fontFamily: "'Permanent Marker', cursive", fontSize: 16, lineHeight: 1, color: INK_STRONG, filter: "url(#marker)" }}
        >
          copied!
        </span>
      )}
    </button>
  );
};

export const AboutContent = ({ inPanel = false }: { inPanel?: boolean }) => {
  const wrap = inPanel ? "" : "max-w-[1120px] mx-auto px-6 md:px-8 xl:px-0";
  return (
    <div className="font-sans">
      <h1 className="sr-only">About Stella Peng — a collection of curiosities</h1>

      {/* the marker ink for the school cheers: edges just a touch uneven, as a
          felt tip leaves them */}
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <filter id="marker" x="-10%" y="-20%" width="120%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="2" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.4" />
        </filter>
      </svg>

      {/* Introduction spacer (in the panel, just enough to bring the top
          divider past the reveal's 40px in-view margin) */}
      <div className={inPanel ? "h-4" : "h-6 md:h-[30px]"} />

      {/* Profile and experience */}
      <section className={`${wrap} pb-16`}>
        <Perforation />
        <div className="mt-6 flex flex-col md:flex-row">
          <div className={PROFILE_COL}>
            <Label>Stella Peng</Label>
            {/* the intro is centred, top to bottom, on the entries beside it */}
            <div className={`${PROFILE_BODY} flex-1 justify-center`}>
              <FocusText delay={0.08} className="text-[14px] leading-[1.65]" style={{ color: INK_MUTED }}>
                Stella here. Product designer in Seattle, by way of TikTok and a few 0→1 startups. Building
                something, or just want to swap playlists? <ReachOut />
              </FocusText>
            </div>
          </div>
          <Perforation vertical delay={0.1} className="hidden md:block self-stretch" weight={0.6} />
          <Perforation delay={0.1} className="md:hidden mx-6" weight={0.6} />
          <div className={PROFILE_COL}>
            <Label delay={0.16}>Education</Label>
            <div className={`${PROFILE_BODY} gap-4`}>
              <Entry delay={0.24} title="University of Washington" detail="M.S. in HCI + Design ✶ Summer 2027" cheer={{ text: "Go Dawgs!", color: "#4B2E83", tilt: 5 }} />
              <Entry delay={0.32} title="University of Michigan" detail="B.A. in Art & Design ✶ Winter 2025" cheer={{ text: "Go Blue!", color: "#00274C", tilt: -3 }} />
            </div>
          </div>
          <Perforation vertical delay={0.2} className="hidden md:block self-stretch" weight={0.6} />
          <Perforation delay={0.2} className="md:hidden mx-6" weight={0.6} />
          <div className={PROFILE_COL}>
            <Label delay={0.32}>Experience</Label>
            <div className={`${PROFILE_BODY} gap-4`}>
              <Entry delay={0.4} title="TikTok" detail="2026 ✶ Product Design Intern ✶ Social" />
              <Entry delay={0.48} title="Desai Accelerator & AskSia.AI" detail="2025 ✶ Product Design Intern" />
            </div>
          </div>
        </div>
        <Perforation delay={0.3} className="mt-6" />
      </section>

      {/* Object collection (labels aren't selectable: they're part of the objects) */}
      <section className={`${wrap} select-none`}>
        <ObjectGrid />
      </section>

      {/* Closing divider */}
      <div className={`${wrap} pt-[52px] pb-[38px]`}>
        <Perforation dash={3} gap={4} />
      </div>

      {/* Name card */}
      <section className={`pt-16 ${inPanel ? "pb-8" : "pb-[120px] px-6 md:px-8 xl:px-0"} overflow-hidden select-none`}>
        <NameCardSection />
      </section>
    </div>
  );
};
