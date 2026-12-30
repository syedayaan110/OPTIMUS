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
  // Unit-circle geometry does not depend on the clock or the canvas resolution.
  function circle(count) {
    return Array.from({ length: count + 1 }, (_, i) => {
      const a = (tau * i) / count;
      return [
        cos(a),
        sin(a),
        sin(3 * a),
        cos(3 * a),
        cos(5 * a),
        sin(5 * a),
        sin(8 * a),
        cos(8 * a),
      ];
    });
  }
  const stars = Array.from({ length: 820 }, () => {
    const a = random() * tau,
      b = random(),
      c = random(),
      d = random();
    const radius = 0.99 + b * b * 2.95;
    return [
      cos(a) * radius,
      sin(a) * radius * (1 - b * 0.66),
      0.38 + c * (b > 0.34 ? 1.1 : 1.5),
      (0.15 + 0.46 * d) * (1 - b * 0.77),
      a,
    ];
  });
  let last = 0,
    w = 0,
    h = 0,
    ratio = 0,
    r = 0,
    frame = 0,
    compact,
    mesh,
    edge;
  function size() {
    const nextW = canvas.clientWidth,
      nextH = canvas.clientHeight;
    if (!nextW || !nextH) {
      r = 0;
      return;
    }
    const nextRatio = Math.min(nextW < 600 ? 1.5 : 2, devicePixelRatio || 1);
    if (r && w === nextW && h === nextH && ratio === nextRatio) return;
    w = nextW;
    h = nextH;
    ratio = nextRatio;
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    r = Math.min(113, w * 0.235, h * 0.242);
    if (compact !== w < 600) {
      compact = w < 600;
      mesh = circle(compact ? 80 : 112);
      edge = circle(compact ? 106 : 154);
    }
  }
  function filament(points, incl, ca, sa, base, u, v, z) {
    const a = 0.08 * cos(u),
      b = 0.08 * sin(u),
      c = 0.045 * cos(v),
      d = 0.045 * sin(v),
      e = 0.028 * cos(z),
      f = 0.028 * sin(z);
    ctx.beginPath();
    for (const p of points) {
      const rad =
        r *
        (base +
          a * p[2] +
          b * p[3] +
          c * p[4] -
          d * p[5] +
          e * p[6] +
          f * p[7]);
      const x = rad * p[0],
        y = rad * incl * p[1];
      ctx.lineTo(ca * x - sa * y, sa * x + ca * y);
    }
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
    ctx.fillStyle = "#58d9ff";
    for (const [x, y, z, alpha, phase] of stars) {
      ctx.globalAlpha = alpha * (0.86 + 0.14 * sin(t * 4 + phase));
      ctx.fillRect(x * r, y * r, z, z);
    }
    ctx.globalAlpha = 1;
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
    const count = compact ? 64 : 96;
    for (let j = 0; j < count; j++) {
      const p = (j / count) * tau,
        u = p + t * 0.57;
      const angle = p + 0.5 * sin(u * 3) + t * 0.27;
      const incl = 0.29 + 0.66 * (0.5 + 0.5 * sin(3 * p + t));
      filament(
        mesh,
        incl,
        cos(angle),
        sin(angle),
        0.91,
        u * 4,
        -u * 3 + t,
        p * 5 - t,
      );
      ctx.strokeStyle = j % 4 ? "#0ea9ef44" : "#4effff8c";
      ctx.lineWidth = (j % 4 ? 0.64 : 0.87) * (compact ? 1.35 : 1);
      ctx.stroke();
    }
    for (let j = 0; j < 26; j += compact ? 2 : 1) {
      filament(
        edge,
        1,
        1,
        0,
        0.942,
        j * 0.081 + t,
        -j * 0.15 - t,
        -j * 0.27 + t,
      );
      ctx.strokeStyle = j % 6 ? "#14e5ff68" : "#56edffbb";
      ctx.lineWidth = compact ? 1 : 0.73;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  function tick(ms) {
    frame = 0;
    if (document.hidden || reduced.matches || !r) return;
    if (ms - last >= (compact ? 65 : 49)) {
      last = ms;
      paint(ms / 1000);
    }
    frame = requestAnimationFrame(tick);
  }
  function start() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (document.hidden) return;
    size();
    if (!r) return;
    last = performance.now();
    paint(reduced.matches ? 0 : last / 1000);
    if (!reduced.matches) frame = requestAnimationFrame(tick);
  }
  new ResizeObserver(start).observe(canvas);
  reduced.addEventListener("change", start);
  document.addEventListener("visibilitychange", start);
}
