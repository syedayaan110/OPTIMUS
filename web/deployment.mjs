// Stage one target in a fresh directory. No Git metadata, model files, local
// credentials, package caches or test fixtures belong in a Vercel deployment.
import { copyFile, lstat, mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const serverFiles = [
  "api/chat.js",
  "api/vision.js",
  "api/research.js",
  "api/shared.js",
  "api/owner.js",
  "api/v1.js",
  "budget.js",
  "live-data.js",
  "places.js",
  "research-service.js",
  "retrieval.js",
  "shared.js",
  "upstream.js",
  "vault.js",
  // These three pure modules are used on both sides of the HTTP boundary.
  "public/intelligence.js",
  "public/providers.js",
  "public/live.js",
  "package.json",
  "package-lock.json",
  "gateway/404.html",
  "vercel.json",
];

export async function stage(target) {
  if (!["frontend", "backend"].includes(target))
    throw Error("Choose frontend or backend.");
  const frontend = target === "frontend";
  const source = frontend ? join(root, "public") : root;
  const files = frontend ? await readdir(source) : serverFiles;
  const dir = await mkdtemp(join(tmpdir(), "optimus-" + target + "-"));
  try {
    for (const file of files) {
      if (
        frontend &&
        !/^(?:[a-z0-9-]+\.(?:js|css|svg|png|woff2)|(?:index|owner)\.html|manifest\.json|manrope-license\.txt|vercel\.json)$/.test(
          file,
        )
      )
        throw Error("Unexpected file in the frontend directory: " + file);
      if (!(await lstat(join(source, file))).isFile())
        throw Error("Expected a regular file: " + file);
      const output = join(dir, file);
      await mkdir(dirname(output), { recursive: true });
      await copyFile(join(source, file), output);
    }
    return dir;
  } catch (error) {
    await rm(dir, { recursive: true, force: true });
    throw error;
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  console.log(await stage(process.argv[2]));
}
