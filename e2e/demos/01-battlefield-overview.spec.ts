import { test, expect } from "@playwright/test";
import {
  demoClick,
  demoOrbitDrag,
  installDemoCursor,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForGameReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Welcome to Marching Orders, a Lemmings-inspired 3D voxel siege game where you steer an entire column of alien soldiers into a fortified tower.",
  orbit:
    "Drag anywhere on the battlefield to orbit the diorama, inspect the dirt wall, enemy patrol, and the garrisoned stone keep holding the golden vault.",
  iso:
    "Toggle Isometric view for a crisp tactical board perspective that makes sightlines and chokepoints easy to read.",
  speedAndPause:
    "Use the top-right controls to accelerate the march up to four times speed, or pause at any moment to plan your next move.",
  closing:
    "Reset the camera with a single click and watch your reinforcements pour from the drop pod. Next, we will equip troops and steer the column.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "01-battlefield-overview",
    title: "Episode 1 — Battlefield Overview & Camera",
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

test("Episode 1: Battlefield overview, camera orbit, isometric mode, and speed controls", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 1",
    title: "Battlefield Overview",
    subtitle: "Explore the 3D voxel diorama, camera controls, isometric view, and simulation pacing.",
    commands: ["Orbit & Zoom", "Isometric [I]", "Speed [F]", "Pause [Space]"],
  });

  await page.goto(appUrl);
  await waitForGameReady(page, "play");
  await expect(page.locator("#hud-top .hud-level-title")).toContainText("Tutorial Outpost");

  await narrator.say(page, NARRATION.intro);
  await demo.capture(
    page,
    "perspective-overview",
    "Tutorial Outpost loaded in perspective 3D view with the marching column leaving the drop pod.",
  );

  await narrator.speakDuring(page, NARRATION.orbit, async () => {
    await demoOrbitDrag(page, 0.55, 0.5, -180, -40, paced, 400);
    await demoOrbitDrag(page, 0.45, 0.5, 140, 25, paced, 300);
  });
  await demo.capture(
    page,
    "orbited-angle",
    "Orbited camera angle highlighting the dirt wall, yard, and stone keep.",
  );

  await narrator.speakDuring(page, NARRATION.iso, async () => {
    await demoClick(page, page.getByRole("button", { name: /Isometric/ }), paced, 600);
    await expect(page.getByRole("button", { name: /Isometric/ })).toHaveClass(/active/);
  });
  await demo.capture(
    page,
    "isometric-view",
    "Isometric tactical view enabled for clean sightlines across the siege.",
  );

  await narrator.speakDuring(page, NARRATION.speedAndPause, async () => {
    const speedBtn = page.getByRole("button", { name: /Speed/ });
    await demoClick(page, speedBtn, paced, 450);
    await expect(speedBtn).toContainText("2×");
    await demoClick(page, speedBtn, paced, 500);
    await expect(speedBtn).toContainText("4×");
    const pauseBtn = page.getByRole("button", { name: /Pause|Resume/ });
    await demoClick(page, pauseBtn, paced, 500);
    await expect(pauseBtn).toHaveClass(/active/);
  });
  await demo.capture(
    page,
    "paused-tactical-plan",
    "Simulation paused at 4× speed setting while planning placements.",
  );

  await narrator.speakDuring(page, NARRATION.closing, async () => {
    await demoClick(page, page.getByRole("button", { name: /Isometric/ }), paced, 350);
    await demoClick(page, page.getByRole("button", { name: /Reset view/ }), paced, 350);
    await demoClick(page, page.getByRole("button", { name: /Pause|Resume/ }), paced, 350);
  });

  await showOutroSplash(page, narrator);
});
