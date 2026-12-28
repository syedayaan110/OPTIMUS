export function parseSteps(input) {
  const parts = input
    .trim()
    .replace(/^(?:hey )?optimus[, ]+|^please /i, "")
    .split(/\s+then\s+/i);
  if (parts.length > 6 || input.length > 420)
    throw Error("Use up to six short steps.");
  if (
    /\b(password|passcode|otp|cvv|token|verification code|secret|key|pin|bank|credit card|social security)\b|\b(?:sk-|AIza|gsk_|vck_|tvly-)|(?:\d[ -]?){9,}/i.test(
      input,
    )
  )
    throw Error("Keep private details out of this tool.");
  return parts.map((raw) => {
    const s = raw.trim().replace(/[.]$/, "");
    let m = s.match(/^scroll (up|down|to top|to bottom)$/i);
    if (m) return { type: "scroll", label: m[1].toLowerCase() };
    m = s.match(/^(?:type|enter) (.{1,160}?) (?:into|in) (.{1,90})$/i);
    if (m) return { type: "type", value: m[1], label: m[2] };
    m = s.match(/^(highlight|show me|find|click|open)(?: on)? (.{1,90})$/i);
    if (m)
      return {
        type: /^(click|open)$/i.test(m[1]) ? "click" : "highlight",
        label: m[2],
      };
    throw Error("Use “highlight”, “click”, “type … into …” or “scroll down”.");
  });
}

// Executed in an isolated world with only the active tab grant. Never return field values.
export function pageStep(operation, step, choice) {
  const key = "__optimusSelection31";
  const old = globalThis[key];
  function clear() {
    if (old) {
      old.marker?.remove();
      clearTimeout(old.timer);
      document.removeEventListener("keydown", old.cancel, true);
    }
    delete globalThis[key];
  }
  if (operation === "clear") {
    clear();
    return { ok: true };
  }
  const norm = (s) =>
    String(s || "")
      .toLowerCase()
      .trim()
      .replace(/\s+/g, " ");
  const visible = (e) => {
    const r = e.getBoundingClientRect(),
      css = getComputedStyle(e);
    return (
      r.width > 3 &&
      r.height > 3 &&
      css.visibility === "visible" &&
      Number(css.opacity) > 0 &&
      !e.closest(
        '[hidden],[inert],[aria-hidden="true"],[aria-disabled="true"],:disabled',
      )
    );
  };
  const title = (e) =>
    (
      e.getAttribute("aria-label") ||
      e.labels?.[0]?.innerText ||
      e.getAttribute("placeholder") ||
      e.getAttribute("title") ||
      (!e.matches("input,textarea") ? e.innerText : "") ||
      ""
    )
      .trim()
      .slice(0, 110);
  const canUse = (e, t) => {
    if (
      !visible(e) ||
      !t ||
      /password|log ?in|sign ?in|delete|pay(ment)?|subscribe|buy|confirm|agree|publish|post$|send|submit|allow|authorize|transfer|checkout|place order|download|logout|remove|account|security|purchase|upload|sign out|sign up|\botp\b|credit|bank|passcode/i.test(
        t,
      )
    )
      return false;
    if (e.matches("input,textarea")) {
      if (
        step.type === "click" ||
        e.readOnly ||
        e.disabled ||
        !["text", "search", "textarea"].includes(e.type)
      )
        return false;
      const meta = [e.autocomplete, e.name, e.id, e.inputMode].join(" ");
      if (
        /password|otp|passcode|token|secret|credit|bank|payment|one-time|card|email|phone|auth|billing|cc-|pin|username|address|birth|key/i.test(
          meta,
        )
      )
        return false;
      if (
        e.form?.querySelector("input[type=password],input[autocomplete^=cc-]")
      )
        return false;
      if (
        step.type === "type" &&
        (e.value || (e.maxLength >= 0 && e.maxLength < step.value.length))
      )
        return false;
      return true;
    }
    if (step.type === "type") return false;
    if (step.type === "highlight") return true;
    if (e.matches("a[href]")) {
      let u;
      try {
        u = new URL(e.href);
      } catch {
        return false;
      }
      return (
        !u.username &&
        !u.password &&
        u.origin === location.origin &&
        /^https?:$/.test(u.protocol) &&
        !e.download &&
        !e.hasAttribute("download") &&
        !e.hasAttribute("ping") &&
        !/logout|delete|purchase|remove|approve|confirm|subscribe|pay|send|signout|checkout/i.test(
          u.pathname + u.search,
        ) &&
        (!e.target || e.target === "_self")
      );
    }
    return (
      e.matches("button,[role=tab],[role=button]") &&
      !e.form &&
      !e.closest("form") &&
      /^(next|previous|back|forward|menu|filters?|sort|more|details|expand|collapse|settings|home|search|show more|show less|overview|help|read more|close|first|last)( page)?$/i.test(
        t,
      )
    );
  };
  if (operation === "apply") {
    clear();
    if (
      !old ||
      old.expires < Date.now() ||
      location.href !== old.page ||
      old.signature !== JSON.stringify(step)
    )
      return { error: "Selection expired. Preview again." };
    if (step.type === "scroll") {
      const prev = window.scrollY;
      const dest =
        step.label === "to top"
          ? 0
          : step.label === "to bottom"
            ? document.documentElement.scrollHeight
            : prev + innerHeight * (step.label === "up" ? -0.74 : 0.74);
      window.scrollTo({ top: dest, behavior: "instant" });
      return {
        ok: true,
        message: prev === window.scrollY ? "Already at the edge." : "Scrolled.",
      };
    }
    const e = old.el;
    if (
      !e.isConnected ||
      title(e) !== old.text ||
      !canUse(e, old.text) ||
      e.href !== old.href
    )
      return { error: "The target changed. Preview again." };
    const r = e.getBoundingClientRect();
    if (
      !e.contains(
        document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2),
      )
    )
      return { error: "Target is covered. Move the obstruction and retry." };
    if (step.type === "click") {
      e.click();
      return {
        ok: true,
        message: "Click dispatched. Check the result on the page.",
      };
    }
    if (step.type === "type") {
      const proto =
        e.tagName === "INPUT"
          ? HTMLInputElement.prototype
          : HTMLTextAreaElement.prototype;
      e.focus();
      if (!e.isConnected || !canUse(e, old.text) || title(e) !== old.text)
        return { error: "Field changed. Preview again." };
      Object.getOwnPropertyDescriptor(proto, "value").set.call(e, step.value);
      e.dispatchEvent(new Event("input", { bubbles: true }));
      return e.value === step.value
        ? { ok: true, message: "Text entered. Review it before submitting." }
        : { error: "The site changed the field. Review it manually." };
    }
    return { ok: true, message: "Control located." };
  }
  clear();
  const record = {
    page: location.href,
    signature: JSON.stringify(step),
    expires: Date.now() + 30000,
    cancel: (e) => {
      if (e.key === "Escape") clear();
    },
  };
  if (step.type !== "scroll") {
    const term = norm(step.label);
    const all = Array.from(
      document.querySelectorAll(
        "a[href],button,input,textarea,[role=button],[role=tab],summary,select",
      ),
    ).slice(0, 1800);
    const hits = all
      .map((el, i) => ({ el, i, t: title(el) }))
      .filter(({ el, t }) => norm(t).includes(term) && canUse(el, t));
    const exact = hits.filter((x) => norm(x.t) === term),
      matches = exact.length ? exact : hits;
    if (!matches.length)
      return {
        error:
          "No eligible control found. Check its visible label. Sensitive actions stay manual.",
      };
    if (matches.length > 1 && !choice)
      return { options: matches.slice(0, 7).map(({ t, i }) => ({ t, i })) };
    const hit = choice
      ? matches.find((x) => x.i === choice.i && x.t === choice.t)
      : matches[0];
    if (!hit) return { error: "Selection changed. Preview again." };
    const e = hit.el;
    e.scrollIntoView({
      block: "center",
      inline: "nearest",
      behavior: "instant",
    });
    const r = e.getBoundingClientRect(),
      marker = document.createElement("div");
    marker.setAttribute("aria-hidden", "true");
    Object.assign(marker.style, {
      position: "absolute",
      pointerEvents: "none",
      zIndex: "2147483647",
      top: scrollY + r.top - 4 + "px",
      left: scrollX + r.left - 4 + "px",
      width: r.width + 8 + "px",
      height: r.height + 8 + "px",
      boxSizing: "border-box",
      border: "3px solid #00d8f5",
      borderRadius: "8px",
      boxShadow: "0 0 0 2px #002033,0 0 18px #26c6f480",
    });
    document.documentElement.append(marker);
    Object.assign(record, { el: e, marker, text: hit.t, href: e.href });
  }
  globalThis[key] = record;
  record.timer = setTimeout(clear, 30000);
  document.addEventListener("keydown", record.cancel, true);
  return {
    ready: true,
    label: record.text || step.label,
    link: record.href ? new URL(record.href).pathname : "",
  };
}
