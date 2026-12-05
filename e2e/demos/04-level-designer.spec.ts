import { test, expect } from "@playwright/test";
import {
  demoClick,
  demoSelect,
  installDemoCursor,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForGameReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Marching Orders includes a full floating Level Designer where you can sculpt voxel terrain, paint Player or Enemy pods and guards, and tune every game rule.",
  rulesTab:
    "The Rules and budgets tab exposes every simulation parameter, from lethal fall height and hit points to rifle range and crate budgets.",
  generateMaze:
    "Under Generate, switch between pluggable map generators. Picking Maze and clicking Generate builds a complete labyrinth with traps and enemy patrols.",
  generateArena:
    "Switch to Arena for an open pitched battle between opposing columns, or load any of the twelve campaign levels to customize.",
  shareAndPlay:
    "The Share tab exports JSON or copies a self-contained play link, and pressing Play launches your custom siege immediately.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "04-level-designer",
    title: "Episode 4 — Level Designer, Generators & Sharing",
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

test("Episode 4: Level Designer tools, rules, procedural generators, and instant play", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 4",
    title: "Level Designer & Generators",
    subtitle: "Build custom voxel fortresses, run Siege, Maze, and Arena generators, and share play links.",
    commands: ["?edit", "Rules & budgets", "Generate", "▶ Play [P]"],
  });

  await page.goto(`${appUrl}?edit`);
  await waitForGameReady(page, "edit");
  await expect(page.locator("#editor-panel h1")).toContainText("Level Designer");

  await narrator.say(page, NARRATION.intro);
  await demo.capture(
    page,
    "designer-tools",
    "Floating Level Designer panel open on the Tools tab with voxel, guard, and team paint controls.",
  );

  await narrator.speakDuring(page, NARRATION.rulesTab, async () => {
    await demoClick(
      page,
      page.locator("#editor-panel .editor-tab", { hasText: "Rules & budgets" }),
      paced,
      500,
    );
  });
  await demo.capture(
    page,
    "rules-and-budgets",
    "Rules and budgets tab exposing tunable hit points, kit stats, and crate/sign counts.",
  );

  await narrator.speakDuring(page, NARRATION.generateMaze, async () => {
    await demoClick(
      page,
      page.locator("#editor-panel .editor-tab", { hasText: "Generate" }),
      paced,
      400,
    );
    const genSelect = page
      .locator("#editor-panel .editor-page.active select")
      .first();
    await demoSelect(page, genSelect, "maze", paced, 400);
    await demoClick(
      page,
      page.locator("#editor-panel .editor-page.active").getByRole("button", {
        name: "Generate",
        exact: true,
      }),
      paced,
      600,
    );
  });
  await demo.capture(
    page,
    "generated-maze",
    "Procedural Maze level generated live inside the 3D designer viewport.",
  );

  await narrator.speakDuring(page, NARRATION.generateArena, async () => {
    const genSelect = page
      .locator("#editor-panel .editor-page.active select")
      .first();
    await demoSelect(page, genSelect, "arena", paced, 400);
    await demoClick(
      page,
      page.locator("#editor-panel .editor-page.active").getByRole("button", {
        name: "Generate",
        exact: true,
      }),
      paced,
      600,
    );
  });
  await demo.capture(
    page,
    "generated-arena",
    "Procedural Arena map generated for open opposing-column skirmishes.",
  );

  await narrator.speakDuring(page, NARRATION.shareAndPlay, async () => {
    await demoClick(
      page,
      page.locator("#editor-panel .editor-tab", { hasText: "Share" }),
      paced,
      500,
    );
    await demo.capture(
      page,
      "share-tab",
      "Share tab offering JSON download, clipboard copy, and self-contained play URLs.",
    );
    await demoClick(
      page,
      page.locator("#editor-panel .editor-header").getByRole("button", { name: /Play/ }),
      paced,
      600,
    );
    await waitForGameReady(page, "play");
    if (paced) await page.waitForTimeout(1200);
  });
  await demo.capture(
    page,
    "playing-generated-arena",
    "Generated Arena level launched directly into live play from the designer.",
  );

  await showOutroSplash(page, narrator);
});
