import { existsSync, readFileSync, statSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import type { Page } from "@playwright/test";
import { DemoReport } from "../demoReport";
import { DemoNarrator } from "../narrator";
import { createSplashHelpers } from "./splash";
import { demoClick, demoSelect, demoType, installDemoCursor } from "./uiMotion";

export { demoClick, demoSelect, demoType, installDemoCursor };

const PROJECT_NAME = "Marching Orders";
const SUBPROJECT_ROOT = path.resolve(import.meta.dirname, "..", "..");
const E2E_ROOT = path.resolve(import.meta.dirname, "..");
const THREE_ROOT = path.join(E2E_ROOT, "node_modules", "three");

export const DEMO_ROOT = path.join(SUBPROJECT_ROOT, "demo");
export const SERIES_DIR = path.join(DEMO_ROOT, "series");
const TOKENS_CSS_PATH: string | undefined = undefined;

const splash = createSplashHelpers({
  brandLabel: "Marching Orders · Voxel Siege",
  repoUrl: "https://games.cognotik.com/games/marching-orders/index.html",
  installCmd: "npx serve games/marching-orders",
  tokensCssPath: TOKENS_CSS_PATH,
});

export const { showIntroSplash, showOutroSplash } = splash;

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".wasm": "application/wasm",
};

interface StaticServer {
  url: string;
  stop: () => Promise<void>;
}

async function startStaticAppServer(): Promise<StaticServer> {
  const server = http.createServer((req, res) => {
    const rawUrl = req.url || "/";
    const pathname = decodeURIComponent(rawUrl.split("?")[0]);

    let filePath: string;
    if (pathname.startsWith("/__vendor/three/")) {
      const rel = pathname.slice("/__vendor/three/".length);
      filePath = path.resolve(THREE_ROOT, rel);
      if (!filePath.startsWith(THREE_ROOT)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
    } else {
      const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
      filePath = path.resolve(SUBPROJECT_ROOT, rel);
      if (!filePath.startsWith(SUBPROJECT_ROOT)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
    }

    if (existsSync(filePath) && statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }

    if (!existsSync(filePath) || !statSync(filePath).isFile()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || "application/octet-stream";

    // Rewrite CDN Three.js import map to our local vendor mount when available
    // so tests run deterministically offline without hitting unpkg.com.
    if (filePath === path.join(SUBPROJECT_ROOT, "index.html") && existsSync(THREE_ROOT)) {
      const html = readFileSync(filePath, "utf8").replaceAll(
        "https://unpkg.com/three@0.160.0/",
        "/__vendor/three/",
      );
      res.writeHead(200, {
        "Content-Type": mime,
        "Cache-Control": "no-store",
      });
      res.end(html);
      return;
    }

    res.writeHead(200, {
      "Content-Type": mime,
      "Cache-Control": "no-store",
    });
    res.end(readFileSync(filePath));
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address() as AddressInfo;
  const url = `http://127.0.0.1:${addr.port}/`;

  return {
    url,
    stop: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

/**
 * Wait until the Three.js canvas is mounted and the game HUD or Editor has initialized.
 */
export async function waitForGameReady(
  page: Page,
  mode: "play" | "edit" = "play",
): Promise<void> {
  await page.locator("#app canvas").waitFor({ state: "visible", timeout: 20000 });
  if (mode === "edit") {
    await page.locator("#editor-panel").waitFor({ state: "visible", timeout: 20000 });
  } else {
    await page.locator("#hud-top h1").waitFor({ state: "visible", timeout: 20000 });
    await page.waitForFunction(
      () => {
        const h1 = document.querySelector("#hud-top h1");
        return Boolean(h1 && h1.textContent && h1.textContent.trim().length > 0);
      },
      { timeout: 20000 },
    );
  }
  // Let a few animation frames paint so the 3D scene is crisp.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/**
 * Smoothly glide the demo cursor to a relative (0..1, 0..1) coordinate on the 3D canvas
 * and click (left or right).
 */
export async function demoClickCanvas(
  page: Page,
  relX: number,
  relY: number,
  paced: boolean,
  options: { button?: "left" | "right"; pauseAfterMs?: number } = {},
): Promise<void> {
  const { button = "left", pauseAfterMs = 450 } = options;
  const canvas = page.locator("#app canvas");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Canvas bounding box unavailable");
  const x = box.x + box.width * relX;
  const y = box.y + box.height * relY;

  if (!paced) {
    await page.mouse.move(x, y);
    await page.mouse.click(x, y, { button });
    return;
  }

  await page.evaluate(
    ([cx, cy]) => {
      (window as any).__demoCursorMove?.(cx, cy);
    },
    [x, y],
  );
  await page.mouse.move(x, y, { steps: 12 });
  await page.waitForTimeout(260);
  await page.evaluate(
    ([cx, cy]) => {
      (window as any).__demoCursorClick?.(cx, cy);
    },
    [x, y],
  );
  await page.mouse.click(x, y, { button });
  if (pauseAfterMs > 0) await page.waitForTimeout(pauseAfterMs);
}

/**
 * Smoothly orbit the 3D camera by dragging on the canvas.
 */
export async function demoOrbitDrag(
  page: Page,
  startRelX: number,
  startRelY: number,
  dx: number,
  dy: number,
  paced: boolean,
  pauseAfterMs = 400,
): Promise<void> {
  const canvas = page.locator("#app canvas");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Canvas bounding box unavailable");
  const sx = box.x + box.width * startRelX;
  const sy = box.y + box.height * startRelY;
  const ex = sx + dx;
  const ey = sy + dy;

  if (!paced) {
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(ex, ey, { steps: 8 });
    await page.mouse.up();
    return;
  }

  await page.evaluate(
    ([cx, cy]) => {
      (window as any).__demoCursorMove?.(cx, cy);
    },
    [sx, sy],
  );
  await page.mouse.move(sx, sy, { steps: 8 });
  await page.waitForTimeout(180);
  await page.mouse.down();
  const steps = 18;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const cx = sx + dx * t;
    const cy = sy + dy * t;
    await page.mouse.move(cx, cy);
    await page.evaluate(
      ([px, py]) => {
        (window as any).__demoCursorMove?.(px, py);
      },
      [cx, cy],
    );
    await page.waitForTimeout(25);
  }
  await page.mouse.up();
  if (pauseAfterMs > 0) await page.waitForTimeout(pauseAfterMs);
}

export interface EpisodeContext {
  slug: string;
  title: string;
  appUrl: string;
  demo: DemoReport;
  narrator: DemoNarrator;
  stopAll: (passed: boolean, rawVideoPath?: string) => Promise<void>;
}

export async function setupEpisode(options: {
  slug: string;
  title: string;
  narrationLines: readonly string[];
}): Promise<EpisodeContext> {
  const episodeDir = path.join(SERIES_DIR, options.slug);
  const demo = new DemoReport({
    demoDir: episodeDir,
    demoRoot: DEMO_ROOT,
    title: options.title,
    projectName: PROJECT_NAME,
    tokensCssPath: TOKENS_CSS_PATH,
  });
  const narrator = new DemoNarrator();

  demo.init();
  await narrator.prerender(options.narrationLines);

  if (process.env.DEMO_THEME?.trim()) {
    demo.setTheme(process.env.DEMO_THEME.trim());
  }

  const server = await startStaticAppServer();

  return {
    slug: options.slug,
    title: options.title,
    appUrl: server.url,
    demo,
    narrator,
    stopAll: async (passed: boolean, rawVideoPath?: string) => {
      try {
        if (passed && narrator.enabled && rawVideoPath) {
          const composed = narrator.composeVideo(rawVideoPath, demo.demoDir, "video");
          demo.setVideo({
            videoRelPath: path.basename(composed.videoPath),
            srtRelPath: path.basename(composed.srtPath),
            vttRelPath: path.basename(composed.vttPath),
            ttsProvider: composed.provider,
            durationSec: composed.durationSec,
            cueCount: composed.cueCount,
          });
        }
      } finally {
        narrator.cleanup();
        demo.write();
        await server.stop();
      }
    },
  };
}
