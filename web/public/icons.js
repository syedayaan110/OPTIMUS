// Interface glyphs. Only application-defined names are mounted.
const paths = {
  pin: "M15 3l6 6-3 1-4 5-1 5-9-9 5-1 5-4zM9 15l-6 6",
  slash: "M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0M14 7l-4 10",
  copy: "M8 8h12v13H8zM4 16V3h12",
  tick: "m4 12 5 5L20 6",
  screen:
    "M9 3H5a2 2 0 0 0-2 2v4m0 6v4a2 2 0 0 0 2 2h4M15 3h4a2 2 0 0 1 2 2v4m-6 12h4a2 2 0 0 0 2-2v-4M8 8l3 9 1.7-4.3L17 11Z",
  repeat:
    "m16 2 4 4-4 4M4 10V9a3 3 0 0 1 3-3h13M8 22l-4-4 4-4m12 0v1a3 3 0 0 1-3 3H4",
  inbox: "M3 13l3-9h12l3 9v6H3zM3 13h5l2 3h4l2-3h5",
  plus: "M12 4v16M4 12h16",
  new: "M12 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6M10 11 18 3a2.1 2.1 0 0 1 3 3l-8 8-4 1z",
  search: "M17 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
  chat: "M21 11.5a9 9 0 0 1-9.5 9A10 10 0 0 1 7 19.4L2.8 21 4 16.4a9 9 0 1 1 17-4.9Z",
  tasks:
    "M9 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6M8 11l4 4 9-11",
  brain:
    "M12 6c0-4-6-5-6-1a4 4 0 0 0-2 6 4 4 0 0 0 1 7c1 5 7 4 7 0zm0 0c0-4 6-5 6-1a4 4 0 0 1 2 6 4 4 0 0 1-1 7c-1 5-7 4-7 0M6 5c0 1 0 2 1 2m11-2q0 2-1 2M4 11l2 1m14-1-2 1m-6-3q-3 0-3 3m3 2q3 0 3 3",
  memory: "m2.5 7 9.5-5 9.5 5-9.5 5zM2.5 12l9.5 5 9.5-5M2.5 17l9.5 5 9.5-5",
  gear: "M10 2h4l.6 2.4 2.2 1.3 2.4-.7 2 3.4-1.8 1.8v3.6l1.8 1.8-2 3.4-2.4-.7-2.2 1.3L14 22h-4l-.6-2.4-2.2-1.3-2.4.7-2-3.4 1.8-1.8v-3.6L2.8 8.4l2-3.4 2.4.7 2.2-1.3zM15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0",
  panel:
    "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM9 4v16",
  down: "m6 9 6 6 6-6",
  up: "M12 20V4m-7 7 7-7 7 7",
  arrow: "M6 18 18 6M6 6h12v12",
  time: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
  sound: "M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14",
  mute: "M3 9h4l5-5v16l-5-5H3zm13 1 5 5m0-5-5 5",
  waves: "M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4",
  mic: "M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 11v1a7 7 0 0 0 14 0v-1m-7 8v3",
  globe:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c6 5 6 15 0 20-6-5-6-15 0-20Z",
  sun: "M17 18a5 5 0 0 0-10 0m5-14v4M2 18h20M5 21h14M4 9l2 2m14-2-2 2M2 14l1 .4m19-.4-1 .4",
  plan: "M9 5h12M9 12h12M9 19h12M2 5l1.5 1.5L6 3M2 12l1.5 1.5L6 10M2 19l1.5 1.5L6 17",
  code: "m7 6-6 6 6 6M17 6l6 6-6 6M14 4l-4 16",
  clip: "m20 11-9 9a5.7 5.7 0 0 1-8-8L13 2a4.2 4.2 0 0 1 6 6L9 18a2.1 2.1 0 0 1-3-3l9-9",
  lock: "M7 10V7a5 5 0 0 1 10 0v3M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM12 14v3",
  dots: "M5 12a.85.85 0 1 0 0 .1M12 12a.85.85 0 1 0 0 .1M19 12a.85.85 0 1 0 0 .1",
  x: "M6 6l12 12M18 6 6 18",
  chip: "M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3",
  file: "M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h6",
  transfer: "M3 7h18l-4-4m4 14H3l4 4",
  bin: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  more: "m9 6 6 6-6 6",
  focus: "M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M9 2h6m-3 4V2m6 6 2-2m-8 8 3-4",
};
export function icon(name) {
  const ns = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(ns, "svg"),
    path = document.createElementNS(ns, "path");
  for (const [k, v] of Object.entries({
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 1.7,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  }))
    svg.setAttribute(k, v);
  path.setAttribute("d", paths[name] || paths.chat);
  svg.append(path);
  return svg;
}
export function mountIcons() {
  document
    .querySelectorAll("[data-i]")
    .forEach((el) => el.replaceWith(icon(el.dataset.i)));
}
