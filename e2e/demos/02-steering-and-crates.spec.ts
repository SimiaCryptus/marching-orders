import { test, expect } from "@playwright/test";
import {
  demoClick,
  demoClickCanvas,
  installDemoCursor,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForGameReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "In Marching Orders you never control a single soldier directly. Instead, you shape the battlefield with equipment crates and directional signs.",
  crates:
    "Open the crates popout to see every available kit: rifles, pickaxes, ladders, bridges, medics, grenades, armor, parachutes, and builders.",
  dropPickaxe:
    "Select a Pickaxe crate and drop it ahead of the column. The first trooper to cross it grabs the tool and starts tunneling through the dirt wall.",
  signs:
    "Next, open the signs popout and choose an Arrow sign. Press Q to rotate its facing, then plant it on the ground to redirect every troop that steps on it.",
  watchAction:
    "Unpause at double speed and watch the column pick up gear, breach the barrier, and flow along your newly programmed route.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "02-steering-and-crates",
    title: "Episode 2 — Equipment Crates & Directional Signs",
    narrationLines: Object.values(NARRATION),
  });
});

test.beforeEach(({}, testInfo) => {
  ep?.demo.startSection(testInfo.title);
});

test.afterEach(async ({ page }, testInfo) => {
  const video = page.video();
  if (video) {
    rawVideoPath = await video.path();
  }
  passed = testInfo.status === "passed";
  ep?.demo.endSection(passed ? "passed" : "failed", testInfo.duration);
});

test.afterAll(async () => {
  await ep?.stopAll(passed, rawVideoPath);
});

test("Episode 2: Equipping crates and steering the column with signs", async ({ page }) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 2",
    title: "Crates & Directional Signs",
    subtitle: "Arm your column with pickaxes and rifles, then program their route with rotatable signs.",
    commands: ["Crates ▾", "Pickaxe", "Signs ▾", "Rotate [Q]"],
  });

  await page.goto(appUrl);
  await waitForGameReady(page, "play");

  // Pause briefly while demonstrating the toolkit popouts cleanly.
  await demoClick(page, page.getByRole("button", { name: /Pause/ }), paced, 300);

  await narrator.say(page, NARRATION.intro);

  const crateMoreBtn = page.locator("#hud-palette .slot-more").nth(0);
  const cratePopout = page.locator("#hud-palette .tool-popout").nth(0);

  await narrator.speakDuring(page, NARRATION.crates, async () => {
    await demoClick(page, crateMoreBtn, paced, 600);
    await expect(cratePopout).toHaveClass(/open/);
  });
  await demo.capture(
    page,
    "crates-popout",
    "Equipment crate popout listing all tactical kits and remaining budgets.",
  );

  await narrator.speakDuring(page, NARRATION.dropPickaxe, async () => {
    const pickaxeBtn = cratePopout.locator("button.tool", { hasText: "Pickaxe" });
    await demoClick(page, pickaxeBtn, paced, 400);
    // Drop the crate directly ahead of the advancing troops on the west side of the dirt wall.
    await demoClickCanvas(page, 0.22, 0.67, paced, { pauseAfterMs: 500 });
  });
  await demo.capture(
    page,
    "pickaxe-placed",
    "Pickaxe crate selected and dropped in the path of the advancing column.",
  );

  const signMoreBtn = page.locator("#hud-palette .slot-more").nth(1);
  const signPopout = page.locator("#hud-palette .tool-popout").nth(1);

  await narrator.speakDuring(page, NARRATION.signs, async () => {
    await demoClick(page, signMoreBtn, paced, 500);
    await expect(signPopout).toHaveClass(/open/);
    const arrowBtn = signPopout.locator("button.tool", { hasText: "Arrow" });
    await demoClick(page, arrowBtn, paced, 350);
    await page.keyboard.press("q");
    if (paced) await page.waitForTimeout(350);
    await demoClickCanvas(page, 0.42, 0.54, paced, { pauseAfterMs: 500 });
  });
  await demo.capture(
    page,
    "arrow-sign-planted",
    "Rotatable Arrow sign planted on the terrain to steer approaching troops.",
  );

  await narrator.speakDuring(page, NARRATION.watchAction, async () => {
    // Clear tool selection, set 2x speed, and resume.
    await page.keyboard.press("Escape");
    await demoClick(page, page.getByRole("button", { name: /Speed/ }), paced, 350);
    await demoClick(page, page.getByRole("button", { name: /Resume|Pause/ }), paced, 400);
    if (paced) await page.waitForTimeout(2200);
  });
  await demo.capture(
    page,
    "column-in-motion",
    "Troops advancing at 2× speed to pick up the crate and follow the planted sign.",
  );

  await showOutroSplash(page, narrator);
});
