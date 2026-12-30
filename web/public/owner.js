import { providers, suggestProvider, validModel } from "./providers.js";
const $ = (id) => document.getElementById(id);
let code = "",
  revision = "",
  busy = false,
  timer,
  generation = 0;
const origin = "https://optimus-chat.vercel.app";
function message(text, error = false) {
  $("message").textContent = text;
  $("message").classList.toggle("error", error);
}
function lock() {
  clearTimeout(timer);
  generation++;
  code = revision = "";
  $("configure").reset();
  $("unlock").reset();
  $("manage").hidden = true;
  $("access").hidden = false;
  $("active").textContent = $("target").textContent = "";
  message("");
}
function touch() {
  clearTimeout(timer);
  if (code) timer = setTimeout(lock, 300000);
}
function selection() {
  const key = $("credential").value.trim(),
    detected = suggestProvider(key);
  const provider = $("provider").value || detected;
  const preset = providers[provider];
  const model = $("model").value.trim();
  $("model").placeholder = preset?.model || "Exact model ID";
  const problem = !key
    ? "Paste a key to see the selected provider."
    : key.startsWith("optown_")
      ? "Use the model key here."
      : !preset
        ? "Choose a provider for this key format."
        : detected && detected !== provider
          ? "The selected provider does not match this key."
          : !validModel(model || preset.model)
            ? "Enter a valid model ID."
            : "";
  $("target").textContent =
    problem ||
    "Test with " +
      (provider === "custom" ? "your configured endpoint" : preset.name) +
      " · " +
      (model || preset.model);
  $("save").disabled = busy || !!problem;
  return { key, provider, model };
}
function render(data) {
  revision = data.revision;
  $("access").hidden = true;
  $("manage").hidden = false;
  $("active").textContent = data.active.enabled
    ? data.active.name + " · " + data.active.model
    : "Shared chat is off";
  $("remove").hidden = !data.active.enabled;
  $("configure").reset();
  $("provider").replaceChildren(new Option("Detect from key", ""));
  for (const [id, p] of Object.entries(providers)) {
    if (id === "custom" && !data.custom) continue;
    $("provider").add(
      new Option(id === "custom" ? "Custom endpoint" : p.name, id),
    );
  }
  selection();
  touch();
}
async function request(action) {
  if (busy || location.origin !== origin) return;
  busy = true;
  const id = generation;
  const payload = {
    action,
    revision,
    ...(action === "save" ? selection() : {}),
  };
  $("credential").value = $("code").value = "";
  for (const el of document.querySelectorAll("button,select,input"))
    el.disabled = true;
  message(
    action === "save"
      ? "Testing the model before switching…"
      : "Checking connection…",
  );
  try {
    const res = await fetch("/api/owner", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + code,
      },
      cache: "no-store",
      redirect: "error",
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(65000),
    });
    const data = await res.json();
    if (generation !== id) return;
    if (!res.ok) {
      if (action === "status" || [403, 409].includes(res.status)) lock();
      message(data.error || "Request failed. Check current settings.", true);
      return;
    }
    render(data);
    if (action !== "status") {
      const check = await fetch("/api/shared", {
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
      const info = await check.json();
      if (generation !== id) return;
      if (
        !check.ok ||
        info.enabled !== data.active.enabled ||
        info.version !== data.active.version
      )
        throw Error();
      message(
        action === "save"
          ? "Test passed. The key is saved and shared chat is live."
          : "Shared chat is off. The saved key was removed.",
      );
    } else message("Unlocked. The saved key is never displayed.");
  } catch {
    if (generation === id) {
      lock();
      message(
        "Could not confirm the current setting. Unlock again to check before retrying.",
        true,
      );
    }
  } finally {
    busy = false;
    for (const el of document.querySelectorAll("button,select,input"))
      el.disabled = false;
    selection();
  }
}
if (location.origin === origin) {
  $("open").disabled = false;
  $("unlock").onsubmit = (e) => {
    e.preventDefault();
    code = $("code").value.trim();
    request("status");
  };
  $("configure").onsubmit = (e) => {
    e.preventDefault();
    if (!$("save").disabled) request("save");
  };
  $("configure").oninput = selection;
  $("provider").onchange = selection;
  $("lock").onclick = lock;
  $("remove").onclick = () => {
    if (
      confirm("Disable shared chat and remove the stored key for all visitors?")
    )
      request("remove");
  };
  addEventListener("pagehide", lock);
  for (const event of ["keydown", "pointerdown", "input"])
    addEventListener(event, touch);
} else {
  $("access").hidden = true;
  message("Open the official OPTIMUS site to manage the shared model.", true);
}
