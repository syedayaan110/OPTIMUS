import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
} from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { execFile } from "node:child_process";
import { research } from "./retrieval.js";
import { empty, Routines } from "./public/routines.js";

export function pcRoutines(folder = join(homedir(), ".optimus")) {
  const path = join(folder, "routines.json");
  return new Routines({
    load: () =>
      existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : empty(),
    save: (data) => {
      mkdirSync(folder, { recursive: true, mode: 0o700 });
      const next = path + "." + crypto.randomUUID() + ".tmp";
      writeFileSync(next, JSON.stringify(data), { flag: "wx", mode: 0o600 });
      renameSync(next, path);
    },
    search: (q, signal) => research(q, undefined, signal),
  });
}
export function launch(name) {
  if (process.platform !== "win32" || !["calculator", "notepad"].includes(name))
    throw Error("Use the Windows launcher for Calculator and Notepad.");
  const exe = join(
    process.env.SystemRoot || "C:\\Windows",
    "System32",
    name === "calculator" ? "calc.exe" : "notepad.exe",
  );
  return new Promise((resolve, reject) => {
    const app = execFile(exe, [], { shell: false });
    app.once("error", () =>
      reject(Error("Windows could not open that application.")),
    );
    app.once("spawn", () =>
      resolve({ message: "Launch request sent to Windows." }),
    );
  });
}
