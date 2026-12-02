// A small burst of confetti, drawn on a throwaway full-screen canvas: little
// rectangles, dots and squiggly ribbons in bright colours, thrown up and out
// from a point, tumbling and fluttering down, then fading. No library; the
// canvas removes itself when the last piece is gone.

const COLORS = ["#2F6BEA", "#F28C28", "#12A37A", "#E8577A", "#8B6CF0", "#F2B92B", "#14B8D6"];

type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  // a tumble around its own axis, so pieces flip and catch the light
  flip: number;
  vflip: number;
  // a little side-to-side sway as it falls
  sway: number;
  shape: "rect" | "dot" | "ribbon";
  size: number;
  color: string;
  life: number;
  ttl: number;
};

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export function burstConfetti(originX: number, originY: number, count = 80) {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = window.innerWidth;
  const H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    width: `${W}px`,
    height: `${H}px`,
    pointerEvents: "none",
    zIndex: "9999",
  });
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.scale(dpr, dpr);

  const pieces: Piece[] = Array.from({ length: count }, () => {
    // thrown mostly upward, fanned out to either side
    const angle = rand(-Math.PI / 2 - 0.95, -Math.PI / 2 + 0.95);
    const speed = rand(4, 9.5);
    const r = Math.random();
    return {
      x: originX + rand(-8, 8),
      y: originY + rand(-4, 4),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      rot: rand(0, Math.PI * 2),
      vrot: rand(-0.25, 0.25),
      flip: rand(0, Math.PI * 2),
      vflip: rand(0.08, 0.22),
      sway: rand(0, Math.PI * 2),
      shape: r < 0.5 ? "rect" : r < 0.72 ? "dot" : "ribbon",
      size: rand(5, 9),
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      life: 0,
      ttl: rand(150, 230), // frames
    };
  });

  const draw = (p: Piece) => {
    const fade = Math.min(1, (p.ttl - p.life) / 30);
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    // the flip squashes the piece as it turns over
    ctx.scale(1, Math.max(0.15, Math.abs(Math.cos(p.flip))));
    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.color;
    if (p.shape === "rect") {
      ctx.fillRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
    } else if (p.shape === "dot") {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * 0.38, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // a short wavy ribbon
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      const len = p.size * 2.2;
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const x = -len / 2 + t * len;
        const y = Math.sin(t * Math.PI * 2 + p.sway) * p.size * 0.35;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  };

  let alive = pieces.length;
  const step = () => {
    ctx.clearRect(0, 0, W, H);
    alive = 0;
    for (const p of pieces) {
      if (p.life >= p.ttl) continue;
      alive++;
      p.life++;
      p.vx *= 0.97;
      p.vy = p.vy * 0.97 + 0.11; // drag, then gravity
      p.sway += 0.12;
      p.x += p.vx + Math.sin(p.sway) * 0.6;
      p.y += p.vy;
      p.rot += p.vrot;
      p.flip += p.vflip;
      draw(p);
    }
    if (alive > 0) requestAnimationFrame(step);
    else canvas.remove();
  };
  requestAnimationFrame(step);
}
