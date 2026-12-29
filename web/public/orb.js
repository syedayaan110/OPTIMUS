// Parametric light filaments on a rotating, rippled sphere.
// Render only on the start screen. Pause with the tab or reduced motion.
export function initializeOrb(canvas) {
  const ctx = canvas.getContext("2d"),
    reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (!ctx) return;
  const tau = 2 * Math.PI,
    { cos, sin } = Math;
  let seed = 1776;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const stars = Array.from({ length: 820 }, () => [
    random() * tau,
    random(),
    random(),
    random(),
  ]);
  let last = 0,
    w,
    h,
    ratio,
    r,
    frame = 0;
  function size() {
    ratio = Math.min(2, devicePixelRatio || 1);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    r = Math.min(113, w * 0.235, h * 0.242);
    paint(last / 1000);
  }
  function ring(rad, start, end, color, width) {
    ctx.beginPath();
    ctx.arc(0, 0, r * rad, start, end);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function halo(scale, colors) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * scale);
    colors.forEach(([stop, c]) => g.addColorStop(stop, c));
    ctx.fillStyle = g;
    ctx.fillRect(-r * scale, -r * scale, r * scale * 2, r * scale * 2);
  }
  function paint(time) {
    if (!r) return;
    const t = time * 0.32;
    ctx.setTransform(ratio, 0, 0, ratio, (w * ratio) / 2, (h * ratio) / 2);
    ctx.clearRect(-w / 2, -h / 2, w, h);
    ctx.globalCompositeOperation = "lighter";
    halo(2.08, [
      [0, "#00344c"],
      [0.41, "#00639a6b"],
      [0.56, "#0068ab32"],
      [1, "#0070bc00"],
    ]);
    halo(1.11, [
      [0, "#061134"],
      [0.65, "#002a6a50"],
      [0.85, "#00a8f048"],
      [0.93, "#00dbff70"],
      [1, "#008fff00"],
    ]);
    for (let j = 0; j < 3; j++) {
      ring(1.23 + j * 0.087, 0, tau, "#5ebeff28", 0.65);
      for (let i = 0; i < 5; i++) {
        const a = (i * tau) / 5 + j * 1.3 + (j % 2 ? 1 : -1) * t * 0.24;
        ring(
          1.23 + j * 0.087,
          a,
          a + 0.21 + j * 0.053,
          j === 1 ? "#6cdfff7a" : "#65c8ff55",
          1,
        );
      }
    }
    for (let i = 0; i < 160; i++) {
      const a = (i * tau) / 160;
      ring(
        1.16,
        a,
        a + 0.005,
        i % 8 ? "#7ed6ff66" : "#8aedffbb",
        i % 8 ? 2 : 6,
      );
    }
    for (const [a, b, c, d] of stars) {
      const rad = (0.99 + b * b * 2.95) * r,
        x = cos(a) * rad,
        y = sin(a) * rad * (1 - b * 0.66);
      const z = 0.38 + c * (b > 0.34 ? 1.1 : 1.5);
      ctx.fillStyle =
        "rgba(88,217,255," +
        (0.15 + 0.46 * d + 0.12 * sin(t * 4 + a)) * (1 - b * 0.77) +
        ")";
      ctx.fillRect(x, y, z, z);
    }
    // A pair of outward-fading wave fields.
    for (let sign of [-1, 1]) {
      const g = ctx.createLinearGradient(
        sign * r,
        0,
        sign * Math.min(w / 2, 4.8 * r),
        0,
      );
      g.addColorStop(0, "#18ecff47");
      g.addColorStop(0.46, "#0d96ff1a");
      g.addColorStop(1, "#008aff00");
      ctx.strokeStyle = g;
      for (let j = 0; j < 16; j++) {
        ctx.beginPath();
        ctx.lineWidth = 0.6;
        for (let i = 0; i < 110; i++) {
          const x = 1 + i * 0.036,
            amp = sin(i * 0.035) * r * 0.27;
          ctx.lineTo(
            sign * r * x,
            amp * (sin(3.3 * x + t + j * 0.19) + 0.18 * sin(8 * x - t)) * 0.76,
          );
        }
        ctx.stroke();
      }
    }
    // Woven longitudinal loops with independent phase and inclination.
    for (let j = 0; j < 100; j++) {
      const p = (j / 100) * tau,
        u = p + t * 0.57;
      const angle = p + 0.5 * sin(u * 3) + t * 0.27;
      const ca = cos(angle),
        sa = sin(angle),
        incl = 0.29 + 0.66 * (0.5 + 0.5 * sin(3 * p + t));
      ctx.beginPath();
      for (let i = 0; i <= 132; i++) {
        const a = (tau * i) / 132;
        const rr =
          r *
          (0.91 +
            0.08 * sin(3 * a + u * 4) +
            0.045 * cos(5 * a - u * 3 + t) +
            0.028 * sin(8 * a + p * 5 - t));
        const x = rr * cos(a),
          y = rr * incl * sin(a);
        ctx.lineTo(ca * x - sa * y, sa * x + ca * y);
      }
      ctx.strokeStyle = j % 4 ? "#0ea9ef44" : "#4effff8c";
      ctx.lineWidth = j % 4 ? 0.64 : 0.87;
      ctx.stroke();
    }
    for (let j = 0; j < 26; j++) {
      ctx.beginPath();
      for (let i = 0; i <= 190; i++) {
        const a = (tau * i) / 190,
          rr =
            r *
            (0.942 +
              0.088 * sin(a * 3 + j * 0.081 + t) +
              0.053 * cos(5 * a + j * 0.15 - t) +
              0.034 * sin(8 * a - j * 0.27 + t));
        ctx.lineTo(rr * cos(a), rr * sin(a));
      }
      ctx.strokeStyle = j % 6 ? "#14e5ff68" : "#56edffbb";
      ctx.lineWidth = 0.73;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  function tick(ms) {
    frame = 0;
    if (document.hidden || reduced.matches || !canvas.clientWidth) return;
    if (ms - last >= 55) {
      last = ms;
      paint(ms / 1000);
    }
    frame = requestAnimationFrame(tick);
  }
  function start() {
    size();
    if (!frame) frame = requestAnimationFrame(tick);
  }
  new ResizeObserver(start).observe(canvas);
  reduced.addEventListener("change", start);
  document.addEventListener("visibilitychange", start);
  start();
}
