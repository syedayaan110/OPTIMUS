import { providers } from "./providers.js";
const $ = (id) => document.getElementById(id);
export function guide({ config, sensitive, personal, settings }) {
  const dialog = $("guide"),
    canvas = $("frame"),
    ctx = canvas.getContext("2d", { alpha: false });
  let version = 0,
    controller = null,
    steps = [],
    index = 0,
    start = null,
    stream = null;
  function note(t) {
    $("guideStatus").textContent = t;
  }
  function clear() {
    ++version;
    controller?.abort();
    controller = null;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    canvas.width = 1;
    canvas.height = 1;
    steps = [];
    index = 0;
    start = null;
    $("photo").value = "";
    $("guideStage").hidden = $("guideAdvice").hidden = true;
    $("inspect").disabled = true;
    $("inspect").textContent = "Get guidance";
    $("guidePin").hidden = true;
    note("");
  }
  function preview(source, w, h) {
    if (!w || !h || w * h > 48000000)
      throw Error("Unsupported size. Try a smaller image.");
    const scale = Math.min(1, 1400 / Math.max(w, h));
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    $("guideStage").hidden = false;
    $("inspect").disabled = false;
    note(
      "Drag over private areas to cover them. Review the image before analysis.",
    );
  }
  $("capture").onclick = async () => {
    clear();
    const ticket = version;
    if (!navigator.mediaDevices?.getDisplayMedia)
      return note(
        "Screen capture is unavailable here. Choose a screenshot instead.",
      );
    let s;
    try {
      s = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      if (version !== ticket) return;
      stream = s;
      const v = document.createElement("video");
      v.muted = true;
      v.playsInline = true;
      v.srcObject = s;
      await v.play();
      if (version === ticket) preview(v, v.videoWidth, v.videoHeight);
    } catch {
      if (version === ticket)
        note("Capture cancelled or unavailable. Choose a screenshot instead.");
    } finally {
      s?.getTracks().forEach((t) => t.stop());
      if (stream === s) stream = null;
    }
  };
  $("upload").onclick = () => $("photo").click();
  $("photo").onchange = async () => {
    const f = $("photo").files[0];
    if (!f) return;
    clear();
    const ticket = version;
    if (
      f.size > 12000000 ||
      !["image/jpeg", "image/webp", "image/png"].includes(f.type)
    )
      return note("Choose a PNG, WebP or JPEG under 12 MB.");
    try {
      const pic = await createImageBitmap(f);
      try {
        if (ticket === version) preview(pic, pic.width, pic.height);
      } finally {
        pic.close();
      }
    } catch {
      note("Could not read that screenshot.");
    }
  };
  const point = (e) => {
    const r = canvas.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * canvas.width) / r.width,
      ((e.clientY - r.top) * canvas.height) / r.height,
    ];
  };
  canvas.onpointerdown = (e) => {
    if (controller) return;
    canvas.setPointerCapture(e.pointerId);
    start = point(e);
  };
  canvas.onpointermove = (e) => {
    if (!start) return;
    const [x, y] = point(e);
    const [a, b] = start;
    Object.assign($("mask").style, {
      left: (100 * Math.min(x, a)) / canvas.width + "%",
      top: (100 * Math.min(y, b)) / canvas.height + "%",
      width: (100 * Math.abs(x - a)) / canvas.width + "%",
      height: (100 * Math.abs(y - b)) / canvas.height + "%",
    });
    $("mask").hidden = false;
  };
  canvas.onpointercancel = () => {
    start = null;
    $("mask").hidden = true;
  };
  canvas.onpointerup = (e) => {
    if (!start) return;
    const [x, y] = point(e),
      [a, b] = start;
    if (Math.abs(x - a) > 3 && Math.abs(y - b) > 3) {
      ctx.fillStyle = "#090a0b";
      ctx.fillRect(
        Math.floor(Math.min(x, a)) - 2,
        Math.floor(Math.min(y, b)) - 2,
        Math.ceil(Math.abs(x - a)) + 4,
        Math.ceil(Math.abs(y - b)) + 4,
      );
      note("Area covered. Choose the image again to start over.");
    }
    canvas.onpointercancel();
  };
  function display() {
    const step = steps[index];
    $("guideAdvice").hidden = false;
    $("guideText").textContent = step.text;
    $("guideNumber").textContent =
      "Step " + (index + 1) + " of " + steps.length;
    $("backStep").disabled = index === 0;
    $("nextStep").disabled = index === steps.length - 1;
    const pin = $("guidePin");
    pin.hidden = step.x === undefined;
    if (!pin.hidden) {
      pin.style.left = step.x + "%";
      pin.style.top = step.y + "%";
      pin.textContent = index + 1;
    }
    personal.speak(step.text);
  }
  $("backStep").onclick = () => {
    if (index) {
      index--;
      display();
    }
  };
  $("nextStep").onclick = () => {
    if (index < steps.length - 1) {
      index++;
      display();
    }
  };
  $("guideSettings").onclick = () => {
    dialog.close();
    settings();
  };
  $("clearFrame").onclick = clear;
  $("inspect").onclick = async () => {
    const { engine, provider, key, model: chosen, shared } = config(),
      hosted = engine === "shared",
      model = hosted ? shared.visionModel : chosen,
      cloud = engine === "cloud";
    if (hosted && !model)
      return note(
        "The host has not enabled screenshot analysis. Select a personal vision model in Settings.",
      );
    if (!hosted && !cloud && (engine !== "ollama" || !model))
      return note(
        "In Settings choose a specific installed vision model in Ollama, or use a cloud model with image support.",
      );
    if (cloud && (!key || !providers[provider]?.url))
      return note(
        "Choose a supported cloud provider in Settings and supply its key.",
      );
    const q = $("guideQuestion").value.trim();
    if (!q || sensitive(q))
      return note("Ask a short question without sensitive information.");
    const target = hosted
      ? shared.name + " via shared AI"
      : cloud
        ? providers[provider].name + " via the app server"
        : "Ollama on this computer";
    if (
      !confirm(
        "Send this visible screenshot and question to " +
          target +
          " using " +
          model +
          "? Check for private details first." +
          (cloud ? " Usage charges may apply." : ""),
      )
    )
      return;
    const jpeg = canvas.toDataURL("image/jpeg", 0.84).split(",")[1];
    if (jpeg.length > 1800000) return note("Use a smaller screenshot.");
    controller = new AbortController();
    const ticket = version;
    $("inspect").disabled = true;
    $("guideAdvice").hidden = $("guidePin").hidden = true;
    note("Reading your screenshot… Close this window to stop waiting.");
    try {
      const r = await fetch(hosted ? "/api/shared" : "/api/vision", {
        method: "POST",
        redirect: "error",
        headers: {
          "Content-Type": "application/json",
          ...(hosted
            ? { "X-Optimus-Shared": shared.version }
            : cloud
              ? { Authorization: "Bearer " + key }
              : {}),
        },
        body: JSON.stringify(
          hosted
            ? { kind: "vision", question: q, jpeg }
            : {
                question: q,
                jpeg,
                provider: cloud ? provider : "ollama",
                model,
              },
        ),
        signal: controller.signal,
      });
      const d = await r.json();
      if (ticket !== version) return;
      if (!r.ok) throw Error(d.error || "No result.");
      steps = d.steps;
      index = 0;
      display();
      note(
        "Markers are estimates. Check the screen before acting. Nothing has been clicked.",
      );
    } catch (e) {
      if (ticket === version) note(e.message);
    } finally {
      if (version === ticket) {
        controller = null;
        $("inspect").disabled = false;
      }
    }
  };
  dialog.onclose = () => {
    clear();
    $("guideQuestion").value = "";
    personal.stop();
  };
  return {
    open: (q = "") => {
      document.body.classList.remove("mobile-open");
      clear();
      $("guideQuestion").value = q;
      const { engine, provider, model, shared } = config();
      $("guideEngine").textContent =
        engine === "shared"
          ? shared.visionModel
            ? shared.name + " · " + shared.visionModel
            : "Choose a vision model"
          : engine === "cloud"
            ? providers[provider].name + " · " + model
            : engine === "ollama" && model
              ? "Ollama · " + model
              : "Select a vision model";
      dialog.showModal();
    },
  };
}
