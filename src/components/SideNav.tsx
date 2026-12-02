import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, Copy } from "lucide-react";
import { useNavSound } from "@/hooks/use-nav-sound";
import { openResume } from "@/lib/resume-events";
import { RESUME_PDF } from "@/data/resume";

// The homepage's left column, after jerryddi.com / yiqyan.xyz: who I am, an
// index of the page, and the ways to get in touch. It stays put
// while the work scrolls beside it. Desktop only; phones get the header.

export type Section = "work" | "visual" | "about";

// Hovering one item fades and softly blurs the others in its group, as the header does.
// Every row is 28px tall: buttons and links otherwise sit on the line box
// differently and come out 28px and 24px.
export const item =
  "relative inline-flex h-7 w-fit items-center text-sm leading-[21px] transition-all duration-700 ease-out group-hover/list:opacity-25 group-hover/list:blur-[0.8px] hover:!opacity-100 hover:!blur-0";

export const Arrow = ({ group }: { group: string }) => (
  <ArrowUpRight
    size={12}
    aria-hidden="true"
    className={`ml-0.5 opacity-0 -translate-x-0.5 transition-all duration-300 ease-out ${group}`}
  />
);

export const Label = ({ children }: { children: string }) => (
  <p className="mb-1.5 text-[12px] leading-5 text-[#c2c2c2] select-none">{children}</p>
);

// a short line in front marks the section on screen: it draws in from nothing
// and nudges the word along, and folds away again when the section changes
const Marker = ({ on }: { on: boolean }) => (
  <span
    aria-hidden="true"
    className={`inline-block h-px bg-foreground transition-all duration-500 ease-out ${
      on ? "w-2 mr-1.5 opacity-100" : "w-0 mr-0 opacity-0"
    }`}
  />
);

export const fade = (delay: number) => ({
  initial: { opacity: 0, filter: "blur(10px)", y: 6 },
  animate: { opacity: 1, filter: "blur(0px)", y: 0, transitionEnd: { filter: "none" } },
  transition: { duration: 1, ease: [0.22, 1, 0.36, 1] as [number, number, number, number], delay },
});

// One line of the nav lists, resolving from a blur in turn. The wrapper takes
// the animation so the link inside keeps its own hover fade and blur.
const STEP_START = 0.75;
const STEP_GAP = 0.06;
const Step = ({ i, children }: { i: number; children: React.ReactNode }) => (
  <motion.div className="flex" {...fade(STEP_START + i * STEP_GAP)}>
    {children}
  </motion.div>
);

// The intro: hovering it leaves the two verbs, "designs" and "builds", sharp
// while everything else blurs and fades with its distance from the nearer of
// them. That's worked out letter by letter, not word by word, so a lone word
// like "mostly." still clears towards the role beside it and hazes away from it.
export type Token = {
  text: string;
  accent?: boolean;
  /** sits right after the previous token, no space */
  glue?: boolean;
  /** starts the second line */
  newline?: boolean;
  /** how a screen reader should say it, when the text is a play on the word */
  spoken?: string;
};
const TITLE: Token[] = [
  // the star stands in for the last "a" of her name (read out as "Stella")
  { text: "Stell✶", spoken: "Stella" },
  { text: "designs", accent: true },
  { text: ",", glue: true },
  { text: "mostly." },
  { text: "builds", accent: true, newline: true },
  { text: ",", glue: true },
  { text: "often." },
];
// How a line of tokens breaks down: words (a glued token joins the one before
// it), and the pieces that blur on their own: an accent whole, anything else
// letter by letter.
type Piece = { token: number; text: string };
const layoutOf = (tokens: Token[]) => {
  const groups = tokens.reduce<number[][]>((gs, t, i) => {
    if (t.glue && gs.length) gs[gs.length - 1].push(i);
    else gs.push([i]);
    return gs;
  }, []);
  const pieces: Piece[] = tokens.flatMap((t, token) =>
    t.accent ? [{ token, text: t.text }] : [...t.text].map((ch) => ({ token, text: ch }))
  );
  const accents = tokens.flatMap((t, i) => (t.accent ? [i] : []));
  return {
    groups,
    pieces,
    piecesOf: (token: number) => pieces.flatMap((p, k) => (p.token === token ? [k] : [])),
    accentPieces: pieces.flatMap((p, k) => (tokens[p.token].accent ? [k] : [])),
    nearestAccent: (i: number) => Math.min(...accents.map((a) => Math.abs(i - a))),
  };
};
// set smaller than the old hero (21px vs 32px), so distances are scaled up to match its feel
const SCALE = 32 / 21;
const blurFor = (d: number) => Math.min(0.4 + d * SCALE * 0.016, 2.8).toFixed(2);
const opacityFor = (d: number) => Math.max(0.88 - d * SCALE * 0.002, 0.35).toFixed(2);

// The intro by default; the 404 page sets its own line in the same voice.
// `still`: no hover effect (phones, where a tap would leave it stuck blurred)
export const Title = ({ tokens = TITLE, still = false }: { tokens?: Token[]; still?: boolean }) => {
  const { groups, pieces, piecesOf, accentPieces, nearestAccent } = useMemo(() => layoutOf(tokens), [tokens]);
  const refs = useRef<(HTMLSpanElement | null)[]>([]);
  const para = useRef<HTMLParagraphElement>(null);
  const [dists, setDists] = useState<number[]>(() => pieces.map((p) => nearestAccent(p.token) * 30));

  // distance from each letter to the nearer accent, as laid out: sideways it
  // counts from the accent's edge (so letters right beside "designer" are
  // nearly sharp), and a line apart counts as far, so each word takes its
  // cue from the role on its own line
  useLayoutEffect(() => {
    const box = (el: HTMLElement | null) => {
      const r = el?.getBoundingClientRect();
      return r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, hw: r.width / 2 } : null;
    };
    const measure = () => {
      const anchors = accentPieces.map((k) => box(refs.current[k])).filter((c): c is NonNullable<typeof c> => !!c);
      if (!anchors.length) return;
      setDists(
        refs.current.map((el) => {
          const c = box(el);
          return c
            ? Math.min(...anchors.map((a) => Math.hypot(Math.max(Math.abs(c.x - a.x) - a.hw, 0), (c.y - a.y) * 3)))
            : 0;
        })
      );
    };
    measure();
    document.fonts?.ready.then(measure);
    // again whenever it reflows (or first gets laid out, if it started hidden)
    const ro = new ResizeObserver(measure);
    if (para.current) ro.observe(para.current);
    return () => ro.disconnect();
  }, [accentPieces]);

  return (
    <p
      ref={para}
      aria-label={tokens.map((t, i) => (i && !t.glue ? " " : "") + (t.spoken ?? t.text)).join("")}
      className="group/title whitespace-nowrap text-[21px] leading-[1.5rem] select-none"
      style={{ color: "var(--title-ink)", fontFamily: "'Baskervville', serif", fontWeight: 500, letterSpacing: "-0.01em" }}
    >
      {groups.map((group, g) => (
        // always two lines, broken after "mostly." (letter-by-letter spans
        // lose a little kerning, enough to push it down a line otherwise)
        <Fragment key={g}>
          {g > 0 && (tokens[group[0]].newline ? <br /> : " ")}
          <span>
            {group.flatMap(piecesOf).map((k) => {
              const accent = tokens[pieces[k].token].accent;
              return (
                <span
                  key={k}
                  ref={(el) => (refs.current[k] = el)}
                  className={
                    accent || still
                      ? "inline-block"
                      : "inline-block transition-[filter,opacity] duration-700 ease-out group-hover/title:[filter:blur(var(--hb))] group-hover/title:opacity-[var(--ho)]"
                  }
                  style={accent ? undefined : ({ "--hb": `${blurFor(dists[k])}px`, "--ho": opacityFor(dists[k]) } as React.CSSProperties)}
                >
                  {pieces[k].text}
                </span>
              );
            })}
          </span>
        </Fragment>
      ))}
    </p>
  );
};

// the two lines under the intro, at the index rows' size (14px) but set closer
const Credits = ({ className = "" }: { className?: string }) => (
  <p className={`text-sm leading-[21px] text-muted-foreground ${className}`}>
    <a href="https://mhcid.washington.edu" target="_blank" rel="noopener noreferrer" className="transition-colors duration-300 hover:text-[#4B2E83]">
      Master's in HCI + Design @UW
    </a>
    <br />
    Prev. design{" "}
    <a href="https://www.tiktok.com" target="_blank" rel="noopener noreferrer" className="transition-colors duration-300 hover:text-[#FF0050]">
      @TikTok
    </a>
  </p>
);

export const OUT_LINKS = [
  ["linkedin", "https://www.linkedin.com/in/stellapengrnr/"],
  ["instagram", "https://www.instagram.com/abtste11a/"],
  ["x/twitter", "https://x.com/abtste11a"],
] as const;

// copies the address rather than opening mail
export const useCopyEmail = () => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText("stellanotfound@gmail.com");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return [copied, copy] as const;
};

// the brand marks for the three links out, drawn in currentColor
const XMark = () => (
  <svg viewBox="0 0 24 24" className="h-[14px] w-[14px]" fill="currentColor" aria-hidden="true">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);
const InstagramMark = () => (
  <svg viewBox="0 0 24 24" className="h-[16px] w-[16px]" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.3" cy="6.7" r="1.1" fill="currentColor" stroke="none" />
  </svg>
);
const LinkedInMark = () => (
  <svg viewBox="0 0 24 24" className="h-[15px] w-[15px]" fill="currentColor" aria-hidden="true">
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
  </svg>
);
const SOCIAL = [
  { label: "X (Twitter)", href: "https://x.com/abtste11a", Mark: XMark },
  { label: "Instagram", href: "https://www.instagram.com/abtste11a/", Mark: InstagramMark },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/stellapengrnr/", Mark: LinkedInMark },
];

// The ways to reach Stella, as soft grey tiles: a wide "email me" (copies the
// email address) over the three social marks. Used in the sidebar, the phone
// footer and the 404 page.
/** `stagger`: when set, each tile resolves from a blur in turn, starting at that delay */
export const ContactLinks = ({ className = "", stagger }: { className?: string; stagger?: number }) => {
  const [copied, copyEmail] = useCopyEmail();
  const enter = (k: number) => (stagger === undefined ? {} : fade(stagger + k * STEP_GAP));
  // dark grey marks and text, a touch darker on hover
  // the logo ⇄ arrow swap on the social tiles: a roll, like a flap board.
  // The logo rides up out of the tile as the arrow rides up into its place
  // (the tile clips them), both on one smooth in-out ease.
  const swapTiming = { transition: "transform 320ms cubic-bezier(0.65, 0, 0.35, 1)" };
  const tile = "rounded-[10px] bg-foreground/[0.05] text-foreground/60 transition-colors duration-200 hover:bg-foreground/[0.09] hover:text-foreground/80";
  return (
    <div className={`grid w-[172px] grid-cols-3 gap-1.5 ${className}`}>
      {/* copies the address; a copy mark slides in after the words on hover. On a
          click "email me" rolls up and away (like the social tiles) and a little
          note rolls in: a tick that draws itself and "copied!", while sparkles pop off the corner */}
      <motion.div {...enter(0)} className="relative col-span-3">
      <motion.button
        type="button"
        onClick={copyEmail}
        className={`${tile} group/email relative w-full flex h-10 items-center justify-center overflow-hidden text-sm`}
        aria-label={copied ? "Email address copied" : "Copy Stella's email address"}
      >
        <span
          className="flex items-center will-change-transform"
          style={{ ...swapTiming, transform: copied ? "translateY(-30px)" : "none" }}
          aria-hidden={copied}
        >
          email me
          <Copy
            size={12}
            aria-hidden="true"
            className="ml-0 w-0 opacity-0 -translate-x-1 transition-all duration-300 ease-out group-hover/email:ml-1.5 group-hover/email:w-3 group-hover/email:opacity-100 group-hover/email:translate-x-0"
          />
        </span>
        <span
          className="absolute inset-0 flex items-center justify-center gap-1.5 text-foreground/80 will-change-transform"
          style={{ ...swapTiming, transform: copied ? "none" : "translateY(30px)" }}
          aria-hidden="true"
        >
          <span className="relative flex">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <motion.path
                d="M4.5 12.5 L 10 18 L 19.5 6.5"
                initial={false}
                animate={{ pathLength: copied ? 1 : 0 }}
                transition={{ duration: copied ? 0.35 : 0, ease: "easeOut", delay: copied ? 0.18 : 0 }}
              />
            </svg>
          </span>
          copied!
        </span>
      </motion.button>
      {/* sparkles bursting off the button's top-right corner, outside the tile */}
      {copied && (
        <span className="pointer-events-none absolute right-1 top-1 text-foreground/60" aria-hidden="true">
          {[
            { x: -4, y: -14, d: 0.35, s: 9 },
            { x: 9, y: -11, d: 0.42, s: 11 },
            { x: 13, y: 2, d: 0.49, s: 8 },
          ].map((p, k) => (
            <span
              key={k}
              className="email-spark absolute left-0 top-0 leading-none"
              style={{ "--sx": `${p.x}px`, "--sy": `${p.y}px`, fontSize: p.s, animationDelay: `${p.d}s` } as React.CSSProperties}
            >
              ✶
            </span>
          ))}
        </span>
      )}
      </motion.div>
      {SOCIAL.map(({ label, href, Mark }, k) => (
        <motion.a {...enter(k + 1)} key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className={`${tile} group/social relative flex h-[38px] items-center justify-center overflow-hidden`}>
          {/* on hover the mark rolls up and away and an "opens elsewhere" arrow rolls up in its place */}
          <span className="flex will-change-transform group-hover/social:-translate-y-[28px]" style={swapTiming}>
            <Mark />
          </span>
          <ArrowUpRight
            size={16}
            aria-hidden="true"
            className="absolute translate-y-[28px] will-change-transform group-hover/social:translate-y-0"
            style={swapTiming}
          />
        </motion.a>
      ))}
    </div>
  );
};

const SideNav = ({ active, onJump }: { active: Section; onJump: (s: Section) => void }) => {
  const playSound = useNavSound();

  const sectionLink = (s: Section, label: string) => (
    <button
      type="button"
      onClick={() => {
        playSound("click");
        onJump(s);
      }}
      className={`${item} ${active === s ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
    >
      <Marker on={active === s} />
      {label}
    </button>
  );

  return (
    <aside className="hidden md:flex sticky top-0 h-screen w-[288px] lg:w-[290px] shrink-0 flex-col justify-between pl-8 pr-2.5 lg:pl-9 py-8 select-none">
      <div>
        <motion.div {...fade(0.3)}>
          <Title />
        </motion.div>

        <motion.div className="mt-3" {...fade(0.6)}>
          <Credits />
        </motion.div>

        {/* the lists come in a line at a time, top to bottom */}
        <nav aria-label="Site" className="mt-14">
          <div>
            <Step i={0}>
              <Label>index</Label>
            </Step>
            <div className="group/list flex flex-col">
              <Step i={1}>{sectionLink("work", "product")}</Step>
              <Step i={2}>{sectionLink("visual", "visual")}</Step>
              <Step i={3}>{sectionLink("about", "about")}</Step>
              <Step i={4}>
                <a
                  href={RESUME_PDF}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    e.preventDefault();
                    openResume();
                  }}
                  className={`${item} text-muted-foreground hover:text-foreground`}
                >
                  resume
                </a>
              </Step>
            </div>
          </div>
        </nav>
      </div>

      {/* the ways to get in touch close the column, level with the foot of the work */}
      <nav aria-label="Contact">
        <ContactLinks stagger={STEP_START + 5 * STEP_GAP} />
      </nav>
    </aside>
  );
};

// Phones: the same pieces stacked instead of in a column. The intro and
// credits open the page, the index rides along at the top in one row (with
// the same marker line), and the ways to get in touch close the page.
export const MobileIntro = ({ active, onJump }: { active: Section; onJump: (s: Section) => void }) => {
  const playSound = useNavSound();
  const link = (s: Section, label: string) => (
    <button
      type="button"
      onClick={() => {
        playSound("click");
        onJump(s);
      }}
      className={`inline-flex h-7 items-center text-sm transition-colors duration-300 ${active === s ? "text-foreground" : "text-muted-foreground"}`}
    >
      <Marker on={active === s} />
      {label}
    </button>
  );

  return (
    <>
      <div className="md:hidden px-6 pt-12 pb-5 select-none">
        <motion.div {...fade(0.2)}>
          <Title still />
        </motion.div>
        <motion.div className="mt-3" {...fade(0.4)}>
          <Credits />
        </motion.div>
      </div>
      {/* sticks to the top of the screen once the intro has scrolled away */}
      <motion.nav
        aria-label="Site"
        className="md:hidden sticky top-0 z-30 mb-3 bg-background/90 backdrop-blur-md px-6 select-none"
        {...fade(0.55)}
      >
        <div className="flex h-12 items-center gap-5">
          {link("work", "product")}
          {link("visual", "visual")}
          {link("about", "about")}
          <a
            href={RESUME_PDF}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              e.preventDefault();
              openResume();
            }}
            className="inline-flex h-7 items-center text-sm text-muted-foreground"
          >
            resume
          </a>
        </div>
      </motion.nav>
    </>
  );
};

export const MobileFoot = () => {
  return (
    <footer className="md:hidden px-6 pt-6 pb-12 select-none">
      <ContactLinks />
    </footer>
  );
};

export default SideNav;
