import { parseSteps, pageStep } from "./actions.mjs";
const $ = (id) => document.getElementById(id);
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const allowed = /^https?:\/\//i.test(tab?.url || "");
$("host").textContent = allowed
  ? new URL(tab.url).hostname
  : "Select a regular website to use this extension.";
let steps = [],
  pos = 0,
  session = 0,
  recording = null,
  documentId;
const status = (msg) => ($("progress").textContent = msg);
async function invoke(operation, choice) {
  const target = {
    tabId: tab.id,
    ...(documentId ? { documentIds: [documentId] } : {}),
  };
  const [r] = await chrome.scripting.executeScript({
    target,
    func: pageStep,
    args: [operation, steps[pos] || null, choice || null],
  });
  if (!r?.result) throw Error();
  documentId = r.documentId;
  return r.result;
}
function stop() {
  session++;
  recording?.abort();
  steps = [];
  pos = 0;
  $("approve").hidden = true;
  $("options").replaceChildren();
  if (documentId) invoke("clear").catch(() => {});
  status("Stopped. Preview a new command to continue.");
}
async function preview(choice, prefix = "") {
  const s = ++session;
  $("options").replaceChildren();
  $("approve").hidden = true;
  try {
    const r = await invoke("preview", choice);
    if (session !== s) return;
    if (r.error) return status(prefix + r.error);
    if (r.options) {
      status(prefix + "Several matches. Choose a target to highlight.");
      r.options.forEach((o, i) => {
        const b = document.createElement("button");
        b.textContent = i + 1 + ". " + o.t;
        b.onclick = () => preview(o);
        $("options").append(b);
      });
      return;
    }
    const step = steps[pos];
    status(
      prefix +
        "Step " +
        (pos + 1) +
        " of " +
        steps.length +
        " · " +
        step.type +
        " " +
        r.label +
        (r.link ? "\n" + r.link : "") +
        (step.type === "type" ? "\nText: " + step.value : "") +
        "\nCheck the page. Approval expires in 30 seconds.",
    );
    $("approve").hidden = false;
    $("approve").textContent =
      step.type === "highlight" ? "Continue" : "Approve step";
  } catch {
    status(
      "This page is unavailable or changed. Reopen the guide on the intended tab.",
    );
  }
}
$("preview").onclick = () => {
  if (!allowed) return;
  stop();
  try {
    steps = parseSteps($("cmd").value);
    preview();
  } catch (e) {
    status(e.message);
  }
};
$("approve").onclick = async () => {
  const s = session;
  $("approve").hidden = true;
  try {
    const r = await invoke("apply");
    if (s !== session) return;
    if (r.error) return status(r.error);
    if (++pos < steps.length) preview(null, r.message + "\n");
    else status(r.message + "\nAll steps handled.");
  } catch {
    status("Page changed. Check the result before continuing.");
  }
};
$("stop").onclick = stop;
$("cmd").oninput = stop;
document.onkeydown = (e) => {
  if (e.key === "Escape") stop();
};
window.addEventListener("pagehide", stop);
$("voice").onclick = () => {
  if (recording) return recording.stop();
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) return status("Speech unavailable. Type the command here.");
  if (
    !confirm(
      "Dictate one command? Browser speech processing may use an online service.",
    )
  )
    return;
  stop();
  const r = (recording = new R());
  r.lang = "en-IN";
  r.onresult = (e) => {
    $("cmd").value = e.results[0][0].transcript;
    status("Review the command, then select Show target.");
  };
  r.onend = () => {
    recording = null;
    $("voice").textContent = "Dictate";
  };
  r.onerror = () => status("Microphone unavailable. Try keyboard dictation.");
  r.start();
  $("voice").textContent = "Listening…";
};
