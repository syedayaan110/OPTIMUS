// Owner-only terminal tool. This file is never served by the website.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { handleChat } from "../web/api/chat.js";
import { settings } from "../web/shared.js";

const host = "https://optimus-chat.vercel.app";
const project = "optimus-chat";
const scope = ["--scope", "ayaan-hasan"];
const messages = [{ role: "user", content: "Reply with the single word OK." }];

function cli(args, input) {
  // All arguments are constants. Keep provider credentials out of argv, logs and files.
  const win = process.platform === "win32";
  const result = spawnSync(
    win ? "cmd.exe" : "vercel",
    win ? ["/d", "/c", "vercel", ...args] : args,
    {
      input,
      stdio: [input === undefined ? "ignore" : "pipe", "ignore", "ignore"],
      timeout: 300000,
      windowsHide: true,
    },
  );
  return result.status === 0 && !result.error;
}
function prompt(text, hidden = false) {
  const output = hidden
    ? new Writable({
        write(_chunk, _encoding, done) {
          done();
        },
      })
    : process.stdout;
  const reader = createInterface({
    input: process.stdin,
    output,
    terminal: true,
    historySize: 0,
  });
  if (hidden) process.stdout.write(text);
  return reader.question(hidden ? "" : text).finally(() => {
    reader.close();
    if (hidden) process.stdout.write("\n");
  });
}
async function verifyKey(config) {
  // Exercise the same adapter, model choice and response checks as visitor chat.
  let status, reply;
  const res = {
    setHeader() {},
    status(code) {
      status = code;
      return this;
    },
    json(body) {
      reply = body;
    },
  };
  await handleChat(
    {
      method: "POST",
      headers: {},
      body: { provider: config.provider, model: config.model, messages },
    },
    res,
    { ...config, gate: async () => true },
  );
  if (status !== 200 || !reply?.reply || reply.truncated) {
    throw Error(
      "Provider test failed. Check that the key can use this model and has quota. Production was left unchanged.",
    );
  }
}

export async function activate(
  raw,
  { run = cli, ask = prompt, request = fetch, wait = delay } = {},
) {
  let config;
  try {
    config = settings({ OPTIMUS_API_KEY: raw });
  } catch {}
  if (!config)
    throw Error(
      "No recognized key. Use the provider and model fields in Vercel for ambiguous or custom keys. Nothing sent.",
    );
  const consent = await ask(
    "Use " +
      config.name +
      " / " +
      config.model +
      " for all visitors? This replaces the production key and runs two test prompts against your quota. Type YES to proceed. ",
  );
  if (consent.trim() !== "YES") return false;
  await verifyKey(config);
  const saved = run(
    [
      "env",
      "add",
      "OPTIMUS_API_KEY",
      "--environment",
      "production",
      "--project",
      project,
      "--sensitive",
      "--force",
      "--yes",
      ...scope,
    ],
    config.key,
  );
  if (!saved)
    throw Error(
      "Vercel could not confirm the Production secret. Check project permissions and CLI version.",
    );
  if (!run(["redeploy", host, "--environment", "production", ...scope]))
    throw Error(
      "The secret was saved. Redeploy the latest production build from Vercel and test Shared AI.",
    );
  let info;
  const url = host + "/api/shared";
  // Only retry discovery during alias propagation. Never retry a billed prompt.
  for (let i = 0; i < 6; i++) {
    if (i) await wait(2500);
    try {
      const status = await request(url, {
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
      info = status.ok ? await status.json() : null;
      if (
        info?.enabled === true &&
        !info.logsPrompts &&
        info.name === config.name &&
        info.model === config.model &&
        /^[a-f0-9]{20}$/.test(info.version)
      )
        break;
    } catch {}
    info = null;
  }
  if (!info)
    throw Error(
      "Production did not report the expected model. Check Vercel deployment status and remove conflicting model or provider overrides.",
    );
  const check = await request(url, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(60000),
    headers: {
      "Content-Type": "application/json",
      Origin: host,
      "X-Optimus-Shared": info.version,
    },
    body: JSON.stringify({ kind: "chat", mode: "direct", messages }),
  }).catch(() => null);
  const data = check?.ok ? await check.json().catch(() => null) : null;
  if (!data?.reply?.trim() || data.truncated)
    throw Error(
      "The production key is configured but visitor chat did not answer. Check quota and deployment logs.",
    );
  return true;
}

async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY)
    throw Error("Open this tool in an interactive terminal.");
  console.log(
    "OPTIMUS owner setup · " +
      host +
      "\nUse a dedicated key with a spending cap. Anyone using this site can consume its quota.",
  );
  const dir = mkdtempSync(join(tmpdir(), "optimus-owner-"));
  const previous = process.cwd();
  try {
    process.chdir(dir);
    if (!cli(["project", "inspect", project, ...scope]))
      throw Error(
        "Install the current Vercel CLI and run vercel login with the project owner account first.",
      );
    const raw = await prompt(
      "Paste the provider key here and press Enter (hidden). ",
      true,
    );
    const ok = await activate(raw);
    console.log(
      ok
        ? "A visitor request received a reply. Open " + host
        : "Cancelled. No changes made.",
    );
  } finally {
    process.chdir(previous);
    rmSync(dir, { recursive: true, force: true });
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
