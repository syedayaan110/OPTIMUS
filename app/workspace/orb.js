// Rasterize the field and two transparent shells at their display size.
// CSS composites the shells. Idle animation never repaints the paths in JS.
const tau = 2 * Math.PI;
const { cos, sin } = Math;

function surface(canvas, scale) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const ratio = Math.min(scale, devicePixelRatio || 1);
  const width = Math.round(w * ratio),
    height = Math.round(h * ratio);
  if (
    canvas.width === width &&
    canvas.height === height &&
    canvas.dataset.drawn
  )
    return;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.dataset.drawn = "1";
  ctx.setTransform(width / w, 0, 0, height / h, width / 2, height / 2);
  return ctx;
}

function glow(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function backdrop(canvas, r) {
  const ctx = surface(canvas, 1.5);
  if (!ctx || !r) return;
  let seed = 1729;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const half = canvas.clientWidth / 2;
  const cycles = Math.min(1, half / (3.8 * r));
  ctx.globalCompositeOperation = "lighter";
  glow(ctx, 0, 0, r * 1.95, "#065fc87a");
  glow(ctx, -r * 0.36, -r * 0.22, r * 1.15, "#00e9ff58");
  glow(ctx, r * 0.46, r * 0.25, r, "#663dffc0");
  // A pair of tapered, twisted ribbons, each with a fine dotted crest.
  for (const side of [-1, 1]) {
    ctx.globalAlpha = 1;
    const ink = side < 0 ? "#39dcff" : "#9581ff";
    const stroke = ctx.createLinearGradient(side * r * 0.75, 0, side * half, 0);
    stroke.addColorStop(0, ink + "0a");
    stroke.addColorStop(0.09, ink + "6d");
    stroke.addColorStop(0.48, ink + "47");
    stroke.addColorStop(1, ink + "00");
    ctx.strokeStyle = stroke;
    const lines = half < 300 ? 15 : 25;
    for (let j = 0; j < lines; j++) {
      const v = j / (lines - 1);
      ctx.beginPath();
      ctx.lineWidth = j % 6 === 0 ? 0.98 : 0.55;
      for (let i = 0; i <= 125; i++) {
        const u = i / 125,
          x = r * 0.77 + (half - r * 0.77) * u;
        const wave =
          sin(12 * u * cycles + v * 2.5 + 0.6) * 0.28 +
          0.15 * sin(u * 19 * cycles - v * 3.6 + 1.1);
        const y = side * r * wave * sin(Math.PI * u) ** 0.7 * (1.3 - u * 0.7);
        ctx.lineTo(side * x, y);
        if (j % 7 === 0 && i % 4 === 0 && u < 0.88) {
          ctx.fillStyle = ink + "56";
          ctx.fillRect(side * x, y, 1.4, 1.4);
        }
      }
      ctx.stroke();
    }
    for (let i = 0; i < half; i++) {
      const u = rand(),
        x = side * (r * 0.77 + (half - 0.77 * r) * u);
      const y = (rand() - 0.5) * 2.95 * r * (1 - u * 0.64);
      const a = rand(),
        s = a * a * 1.7 + 0.33;
      ctx.globalAlpha = (1 - u) * (0.18 + 0.68 * a);
      if (a > 0.986) glow(ctx, x, y, 5.6, ink + "95");
      ctx.fillStyle = i % 4 ? ink : "#e7ffff";
      ctx.fillRect(x, y, s, s);
    }
    ctx.globalAlpha = 1;
  }
  // Reference arcs and graduation marks sit behind the moving shells.
  for (const radius of [1.14, 1.25, 1.34]) {
    ctx.beginPath();
    ctx.arc(0, 0, r * radius, 0, tau);
    ctx.strokeStyle = "#75cfff38";
    ctx.lineWidth = 0.72;
    ctx.stroke();
  }
  for (let i = 0; i < 120; i++) {
    const a = (tau * i) / 120;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.19, a, a + 0.008);
    ctx.strokeStyle = i % 5 ? "#69baff66" : "#8befffba";
    ctx.lineWidth = i % 5 ? 2 : 5;
    ctx.stroke();
  }
}

// Trace a rippled torus using nested phase shifts. The two projections
// rotate independently, so the bright intersections also move.
function shell(canvas, r, overlay) {
  const ctx = surface(canvas, 2);
  if (!ctx || !r) return;
  ctx.globalCompositeOperation = "lighter";
  const spectrum = ctx.createLinearGradient(-r, -r * 0.45, r, r * 0.45);
  const colors = overlay
    ? ["#43f8ff", "#11baff", "#7095ff", "#b986ff"]
    : ["#36eaff", "#35fff4", "#1980ff", "#865bff"];
  colors.forEach((c, i) => spectrum.addColorStop(i / 3, c));
  ctx.strokeStyle = spectrum;
  const n = overlay ? 46 : 78;
  const steps = 192;
  for (let j = 0; j < n; j++) {
    const p = (tau * j) / n;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = (tau * i) / steps;
      const phase = 3 * a + 0.48 * sin(2 * a) + (overlay ? 1.65 : 0);
      const rad =
        r *
        (0.728 +
          0.18 * cos(p) +
          0.114 * sin(phase + p) +
          0.065 * cos(2 * phase - p));
      const angle = a + 0.15 * sin(p + phase) + 0.09 * sin(2 * p - a);
      ctx.lineTo(rad * cos(angle), rad * sin(angle));
    }
    ctx.globalAlpha = j % 7 === 0 ? 0.79 : overlay ? 0.32 : 0.25;
    ctx.lineWidth = j % 7 === 0 ? 0.95 : 0.67;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let k = 0; k < 3; k++) {
    const from = (k * tau) / 3 + (overlay ? 0.2 : 0.8);
    const radius = r * (overlay ? 1.34 : 1.25);
    const x = cos(from) * radius,
      y = sin(from) * radius;
    ctx.beginPath();
    ctx.arc(0, 0, radius, from, from + 0.3 + 0.29 * k);
    ctx.strokeStyle = colors[k] + "a5";
    ctx.lineWidth = 1.15;
    ctx.stroke();
    glow(ctx, x, y, 7, colors[k] + "cc");
    ctx.fillStyle = "#d2ffff";
    ctx.beginPath();
    ctx.arc(x, y, 1.55, 0, tau);
    ctx.fill();
  }
}

export function initializeOrb(orb) {
  const field = document.getElementById("field");
  const flux = document.getElementById("flux");
  function draw() {
    const r = orb.clientWidth * 0.35;
    if (!r) return;
    backdrop(field, r);
    shell(orb, r, false);
    shell(flux, r, true);
  }
  const observer = new ResizeObserver(draw);
  observer.observe(field);
  observer.observe(orb);
}
