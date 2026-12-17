import path from "node:path";
import type { Page } from "@playwright/test";
import {
  createDemoHarness,
  createThreeVendorConfig,
  demoClick,
  demoClickPoint,
  demoDragCanvas,
  demoHoverPoint,
  demoPressKey,
  demoSelect,
  demoSetRange,
  demoType,
  installDemoCursor,
  type EpisodeContext,
} from "@cognotik/e2e-demo-kit";

export {
  demoClick,
  demoClickPoint,
  demoDragCanvas,
  demoHoverPoint,
  demoPressKey,
  demoSelect,
  demoSetRange,
  demoType,
  installDemoCursor,
  type EpisodeContext,
};

const E2E_ROOT = path.resolve(import.meta.dirname, "..");
const REPO_ROOT = path.resolve(E2E_ROOT, "..");

export const harness = createDemoHarness({
  projectName: "Marching Orders",
  brandLabel: "Marching Orders · Voxel Siege",
  repoRoot: REPO_ROOT,
  repoUrl: "https://games.cognotik.com/games/marching-orders/index.html",
  installCmd: "npx serve games/marching-orders",
  server: createThreeVendorConfig(E2E_ROOT, "https://unpkg.com/three@0.160.0/"),
});

export const {
  DEMO_ROOT,
  SERIES_DIR,
  setupEpisode,
  defineEpisode,
  showIntroSplash,
  showOutroSplash,
  buildSeriesIndex,
} = harness;

// --- Game-specific helpers ---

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
    const welcomePlay = page.locator("#welcome-overlay:not(.hidden) #welcome-play");
    if (await welcomePlay.isVisible().catch(() => false)) {
      await welcomePlay.click();
      await page.locator("#welcome-overlay").waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
    }
    await page.locator("#hud-top .hud-level-title").waitFor({ state: "visible", timeout: 20000 });
    await page.waitForFunction(
      () => {
        const title = document.querySelector("#hud-top .hud-level-title");
        return Boolean(title && title.textContent && title.textContent.trim().length > 0);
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

  await demoClickPoint(page, x, y, paced, { button, postPauseMs: pauseAfterMs });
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
