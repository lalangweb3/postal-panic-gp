// POSTAL PANIC GP — make.fun entry point (Node 22, standard library only).
//
// The game is the static site in game/ (index.html + game.js + vendored
// Three.js): a desktop browser plays it fully offline, no network requests.
// This program hands the entry in: it copies game/ and screenshots/ into the
// output directory and writes dossier.json with the vendored make.fun
// library (vendor/makefun-game.ts, kept exactly as the kit hands it out).
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier
//   node main.ts                                          # serve locally instead
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR;

if (out) {
  // Hand-in mode: copy the deliverable, then let the kit library summarise
  // it. The caps mirror the scorer's gate; only text_max_bytes shapes the
  // dossier bytes, the rest refuse what the scorer would refuse.
  mkdirSync(out, { recursive: true });
  cpSync(join(here, "game"), join(out, "game"), { recursive: true });
  if (existsSync(join(here, "screenshots"))) {
    cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
  }
  writeFileSync(
    join(out, "dossier.json"),
    buildDossier(out, {
      text_max_bytes: 163840,
      screenshots: { max: 4, max_bytes: 262144 },
      game_max_files: 993,
      game_max_bytes: 50331648,
      game_path_max_bytes: 1000,
    }),
  );
  console.log("✉ POSTAL PANIC GP dossier written to", join(out, "dossier.json"));
} else {
  // Local play mode: tiny static server for game/.
  const root = join(here, "game");
  const port = Number(process.env.PORT || 4173);
  const MIME: Record<string, string> = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".svg": "image/svg+xml",
  };
  createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", "http://localhost");
      let path = decodeURIComponent(url.pathname);
      if (path === "/") path = "/index.html";
      const file = normalize(join(root, path));
      if (!file.startsWith(root)) {
        res.writeHead(403).end("Forbidden");
        return;
      }
      const body = await readFile(file);
      res.writeHead(200, {
        "Content-Type": MIME[extname(file)] || "application/octet-stream",
        "Cache-Control": "no-store",
      });
      res.end(body);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
    }
  }).listen(port, () => {
    console.log("✉ POSTAL PANIC GP — sunset harbor courier kart racing");
    console.log(`▶ Play at http://localhost:${port}/`);
    console.log("  WASD/arrows drive · SHIFT drift-boost · E item · deliver 3 parcels!");
  });
}
