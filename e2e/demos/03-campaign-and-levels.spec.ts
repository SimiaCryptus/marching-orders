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
    "Marching Orders ships with a twelve-level procedural campaign plus support for standalone JSON levels loaded directly from the URL.",
  menu:
    "Opening the Assault Menu automatically pauses the simulation, giving you quick access to restart, launch the campaign, or jump into the level designer.",
  campaignOne:
    "Click Campaign to start level one. Every campaign map is deterministically built with a balanced toolkit budget matched to its obstacles.",
  campaignFour:
    "Later stages like Campaign level four ramp up corridor length, enemy patrols, and fortified stone keeps.",
  customLevel:
    "You can also load hand-authored levels such as Trenches via the level query parameter, complete with mud, bridges, and custom rules.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "03-campaign-and-levels",
    title: "Episode 3 — Campaign Progression & Custom Levels",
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

test("Episode 3: Assault menu, 12-level campaign, and URL-loaded JSON levels", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 3",
    title: "Campaign & Custom Levels",
    subtitle: "Launch the 12-level procedural campaign or load standalone JSON maps from a URL.",
    commands: ["Menu [M]", "Campaign [C]", "?campaign=4", "?level=levels/trenches.json"],
  });

  await page.goto(appUrl);
  await waitForGameReady(page, "play");

  await narrator.say(page, NARRATION.intro);

  await narrator.speakDuring(page, NARRATION.menu, async () => {
    await demoClick(page, page.getByRole("button", { name: /Menu/ }), paced, 500);
    await expect(page.locator("#hud-menu")).toBeVisible();
  });
  await demo.capture(
    page,
    "assault-menu",
    "Auto-pausing Assault Menu with Resume, Restart, Campaign, and Level designer actions.",
  );

  await narrator.speakDuring(page, NARRATION.campaignOne, async () => {
    await demoClick(
      page,
      page.locator("#hud-menu").getByRole("button", { name: /Campaign/ }),
      paced,
      600,
    );
    await expect(page.locator("#hud-menu")).toBeHidden();
    await demoOrbitDrag(page, 0.52, 0.5, -120, -25, paced, 400);
  });
  await demo.capture(
    page,
    "campaign-level-1",
    "Campaign Level 1 generated deterministically with a starter siege layout.",
  );

  await narrator.speakDuring(page, NARRATION.campaignFour, async () => {
    await page.goto(`${appUrl}?campaign=4`);
    await waitForGameReady(page, "play");
    await demoClick(page, page.getByRole("button", { name: /Isometric/ }), paced, 450);
  });
  await demo.capture(
    page,
    "campaign-level-4",
    "Campaign Level 4 in isometric view showing deeper fortifications and hazards.",
  );

  await narrator.speakDuring(page, NARRATION.customLevel, async () => {
    await page.goto(`${appUrl}?level=levels/trenches.json`);
    await waitForGameReady(page, "play");
    await demoOrbitDrag(page, 0.5, 0.5, 110, -20, paced, 450);
  });
  await demo.capture(
    page,
    "custom-trenches-level",
    "Hand-authored Trenches JSON level loaded via ?level=levels/trenches.json.",
  );

  await showOutroSplash(page, narrator);
});
