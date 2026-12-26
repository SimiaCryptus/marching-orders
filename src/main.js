import { Renderer } from './engine/renderer.js';
import { Input } from './engine/input.js';
import { loadLevel, buildWorld, decodeLevelHash } from './world/level-loader.js';
import { buildCampaignLevel, CAMPAIGN_LENGTH } from './world/level-builder.js';
import { buildClassicLevel, CLASSIC_LEVEL_COUNT } from './world/classic-levels.js';
import { Simulation, GAME_STATUS } from './simulation.js';
import { Hud } from './ui/hud.js';
import { Editor } from './ui/editor.js';
import { EQUIPMENT } from './items/equipment.js';
import { SIGNS, describeSign } from './items/sign.js';
import { TEAM } from './units/team.js';
import { DIR_LABELS, turnAround, turnLeft, turnRight } from './units/pathing.js';
import { themes, applyTheme } from '../themes.js';
import { createThemeSync } from './color/themeSync.js';
import { createUrlSettings, parsers } from './urlSettings.js';
import { createDifficultySync, DEFAULT_DIFFICULTY, normalizeDifficulty } from './difficultySync.js';
import { getDifficultyConfig, applyDifficultyToLevel } from './difficultyConfig.js';

// Fixed-timestep simulation decoupled from the render frame rate (idea.md §6).
const FIXED_DT = 1 / 60;
const MAX_STEPS_PER_FRAME = 8;
const SPEEDS = [1, 2, 4];
const DEFAULT_LEVEL_URL = new URL('./levels/tutorial-outpost.json', import.meta.url);

const MODE = Object.freeze({ PLAY: 'play', EDIT: 'edit' });

const RECORDS_KEY_SIGNATURE = 'marching-orders:records:signature';
const RECORDS_KEY_CLASSIC = 'marching-orders:records:classic';

function recordsKey(classic) {
  return classic ? RECORDS_KEY_CLASSIC : RECORDS_KEY_SIGNATURE;
}

function loadRecords(classic) {
  try {
    const raw = localStorage.getItem(recordsKey(classic));
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLevelRecord(classic, levelKey, timeSec) {
  const records = loadRecords(classic);
  const prev = typeof records[levelKey] === 'number' ? records[levelKey] : null;
  const isNewBest = prev === null || timeSec < prev;
  const bestTime = isNewBest ? timeSec : prev;
  if (isNewBest) {
    records[levelKey] = bestTime;
    try {
      localStorage.setItem(recordsKey(classic), JSON.stringify(records));
    } catch {
      /* ignore storage quota errors */
    }
  }
  return { bestTime, isNewBest };
}

function formatRecordSummary(classic) {
  const records = loadRecords(classic);
  const keys = Object.keys(records);
  if (!keys.length) return '';
  const best = Math.min(...keys.map((k) => records[k]).filter((v) => Number.isFinite(v)));
  const m = Math.floor(best / 60);
  const s = Math.floor(best % 60);
  const formatted = `${m}:${s.toString().padStart(2, '0')}`;
  return `${classic ? 'Classic 2D' : 'Signature 3D'} best: ${keys.length} level${keys.length === 1 ? '' : 's'} cleared · fastest ${formatted}`;
}

/** Player palette: crates, then signs — hotkeys along the number row (1..9, 0, -, =) in that order. */
const HOTKEYS = '1234567890-=[';
const TOOLS = [
  ...Object.entries(EQUIPMENT).map(([key, def]) => ({
    id: `crate:${key}`,
    kind: 'crate',
    key,
    label: def.label,
    color: def.color,
  })),
  ...Object.entries(SIGNS).map(([key, def]) => ({
    id: `sign:${key}`,
    kind: 'sign',
    key,
    label: def.label,
    color: def.color,
  })),
].map((t, i) => ({ ...t, hotkey: HOTKEYS[i] ?? null }));
const HOTKEY_RANGE = `${TOOLS[0].hotkey}…${TOOLS.filter((t) => t.hotkey).pop().hotkey}`;

const DEFAULT_HINT =
  `Pick a crate or a sign (${HOTKEY_RANGE}, or ▾ for the whole list), then click the map — even through a crowd. ` +
  'Q / mouse wheel rotate the sign you are about to plant (its ghost shows where troops will go); ' +
  'right-click or shift-click a placed sign to pick it up, or a troop with a builder kit to start / pause its staircase. ' +
  'V resets the view, M opens the menu, ? shows controls.';

const CLASSIC_HINT =
  'Classic 2D Pathing: pick Blocker or Arrow sign, then click the floor to steer the column. ' +
  'Q / mouse wheel flips the Arrow east/west; right-click or shift-click picks up a sign. ' +
  'Space pauses, V resets the view, M opens the menu, ? shows controls.';

/**
 * Startup options from the page URL:
 *   ?level=<url>     fetch a level JSON file (relative or absolute URL)
 *   #level=<data>    play a level embedded in the URL (created by the designer's "Copy play link")
 *   ?campaign=<n>    play level n (1-based) of the generated campaign
 *   ?speed=<1|2|4>   simulation speed multiplier
 *   ?iso=1           start with isometric camera enabled
 *   ?edit  /  #edit  open the level designer instead of playing
 */
const urlSettings = createUrlSettings({
  schema: {
    level: { default: null },
    campaign: {
      default: null,
      parse: (raw) => {
        const n = Number(raw);
        return Number.isInteger(n) && n >= 1 && n <= CAMPAIGN_LENGTH ? n : null;
      },
      serialize: (v) => String(v),
    },
    speed: {
      default: SPEEDS[0],
      parse: (raw) => {
        const n = Number(raw);
        return SPEEDS.includes(n) ? n : SPEEDS[0];
      },
      serialize: (v) => String(v),
    },
    iso: {
      default: false,
      parse: parsers.bool,
      serialize: (v) => (v ? '1' : null),
    },
    edit: {
      default: false,
      parse: (raw) => raw === '' || raw === '1' || raw === 'true',
      serialize: (v) => (v ? '1' : null),
    },
    classic: {
      default: false,
      parse: parsers.bool,
      serialize: (v) => (v ? '1' : null),
    },
    difficulty: {
      default: DEFAULT_DIFFICULTY,
      parse: (raw) => normalizeDifficulty(raw),
      serialize: (v) => (v === DEFAULT_DIFFICULTY ? null : v),
    },
  },
});

function readStartupOptions() {
  const query = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
  const classicAlias = query.get('mode') === 'classic';
  const autostart =
    query.get('autostart') === '1' || query.get('autostart') === 'true' || query.has('room');
  return {
    levelUrl: query.get('level'),
    levelData: hash.get('level'),
    campaign: query.get('campaign') ?? hash.get('campaign'),
    edit: query.has('edit') || hash.has('edit'),
    classicAlias,
    autostart,
  };
}

class Game {
  constructor(appRoot, hudRoot, editorRoot) {
    this.renderer = new Renderer(appRoot);
    this.hud = new Hud(hudRoot, {
      tools: TOOLS,
      themes,
      onSelectTool: (id) => this.selectTool(this.tool && this.tool.id === id ? null : id),
      onSelectTheme: (id) => this.themeSync?.select(id),
      onSelectDifficulty: (id) => this.difficultySync?.set(id),
      onRestart: () => this.reset({ keepCamera: true }),
      onTogglePause: () => this.togglePause(),
      onToggleIso: () => this.toggleIso(),
      onCycleSpeed: () => this.cycleSpeed(),
      onOpenEditor: () => this.openEditor(),
      onToggleMenu: (open) => this.toggleMenu(open),
      onToggleHelp: (open) => this.toggleHelp(open),
      onSetClassicMode: (on) => this.setClassicMode(on),
      onResetView: () => this.renderer.resetView(),
      onStartCampaign: () => this.startCampaign(),
      onNextLevel: () => this.playNextCampaignLevel(),
    });
    this.themeSync = createThemeSync({
      gameId: 'marching-orders',
      themes,
      onApply: (themeId) => {
        applyTheme(themeId);
        this.renderer.applyThemePalette();
        this.hud.setActiveTheme(themeId);
      },
    });
    this.editor = new Editor(editorRoot, this.renderer, {
      onPlay: (level) => this.playLevel(level, { keepCamera: true }),
    });
    this.input = new Input(this.renderer, {
      onClick: (hit, e) => this.onClick(hit, e),
      onRightClick: (hit, e) => this.onRightClick(hit, e),
      onHover: (hit) => this.onHover(hit),
      onKey: (e) => this.onKey(e),
      onWheel: (hit, steps) => this.onWheel(hit, steps),
    });

    this.mode = MODE.PLAY;
    this.level = null;
    this.world = null;
    this.sim = null;
    this.tool = null;
    this.hover = null;
    this.paused = false;
    this.speedIndex = 0;
    this.iso = false;
    this.accumulator = 0;
    this.lastTime = performance.now();
    this.ended = false;
    this.signDir = 0; // facing given to the next sign placed (DIRS index)
    this.menuOpen = false;
    this.pausedBeforeMenu = false; // pause state the menu restores when it closes
    this.helpOpen = false;
    this.pausedBeforeHelp = false;
    this.welcomeOpen = false;
    this.classicMode = false;

    this.welcomeEl = document.getElementById('welcome-overlay');
    this.welcomeDescEl = document.getElementById('welcome-desc');
    this.welcomeRecordEl = document.getElementById('welcome-record');
    this.welcomeSigBtn = document.getElementById('mode-signature');
    this.welcomeClassicBtn = document.getElementById('mode-classic');
    this.welcomeDifficultySelect = document.getElementById('welcome-difficulty');
    this.welcomePlayBtn = document.getElementById('welcome-play');
    this.welcomeCampaignBtn = document.getElementById('welcome-campaign');
    this.welcomeHelpBtn = document.getElementById('welcome-help');
    this.bindWelcome();

    this.difficultyInfo = null;
    this.difficultyConfig = getDifficultyConfig(DEFAULT_DIFFICULTY);
    this.difficultySync = createDifficultySync({
      onApply: (info, { source }) => this.applyDifficulty(info, source),
    });
    this.hud.populateDifficultySelect((el) => this.difficultySync.populateSelect(el));
    if (this.welcomeDifficultySelect) {
      this.difficultySync.populateSelect(this.welcomeDifficultySelect);
    }
    this.hud.setDifficulty(this.difficultyInfo || this.difficultySync.getInfo());

    document.addEventListener('visibilitychange', () => {
      if (
        document.hidden &&
        this.mode === MODE.PLAY &&
        this.sim &&
        !this.paused &&
        !this.ended &&
        !this.welcomeOpen &&
        !this.menuOpen &&
        !this.helpOpen
      ) {
        this.setPaused(true);
        this.hud.showToast('Paused while tab was hidden. Press Space to resume.', 3500);
      }
    });

    this.hud.setHint(DEFAULT_HINT);
  }

  bindWelcome() {
    if (!this.welcomeEl) return;
    this.welcomeSigBtn?.addEventListener('click', () => this.selectWelcomeMode(false));
    this.welcomeClassicBtn?.addEventListener('click', () => this.selectWelcomeMode(true));
    this.welcomeDifficultySelect?.addEventListener('change', (e) => {
      this.difficultySync?.set(e.target.value);
    });
    this.welcomePlayBtn?.addEventListener('click', () => this.dismissWelcome());
    this.welcomeCampaignBtn?.addEventListener('click', () => {
      this.dismissWelcome({ start: false });
      this.startCampaign(0);
    });
    this.welcomeHelpBtn?.addEventListener('click', () => this.toggleHelp(true));
  }

  applyDifficulty(info, source) {
    this.difficultyInfo = info;
    this.difficultyConfig = getDifficultyConfig(info.id);
    this.hud.setDifficulty(info);
    if (this.welcomeDifficultySelect && this.welcomeDifficultySelect.value !== info.id) {
      this.welcomeDifficultySelect.value = info.id;
    }
    if (source !== 'boot' && source !== 'url') {
      urlSettings.write({ difficulty: info.id });
    }
    if (!this.level || this.mode !== MODE.PLAY || source === 'boot' || source === 'url') {
      return;
    }
    if (this.welcomeOpen || !this.sim || this.sim.time < 0.1 || this.ended) {
      const keepPaused = this.paused || this.welcomeOpen || this.menuOpen;
      this.reset({ keepCamera: true });
      if (keepPaused) this.setPaused(true);
    } else {
      this.hud.showToast(
        `Difficulty set to ${info.label} — restart [R] or start next level to apply.`,
        3500
      );
    }
  }

  selectWelcomeMode(classic) {
    this.classicMode = !!classic;
    this.hud.setClassicMode(this.classicMode);
    urlSettings.write({ classic: this.classicMode });
    this.syncWelcomeUi();
    // Preview the matching mode's opening level behind the welcome overlay.
    if (this.classicMode) {
      this.level = buildClassicLevel(0);
      this.reset();
      this.setPaused(true);
    } else {
      loadLevel(DEFAULT_LEVEL_URL)
        .then((lvl) => {
          if (this.classicMode) return;
          this.level = lvl;
          this.reset();
          if (this.welcomeOpen) this.setPaused(true);
        })
        .catch(() => {});
    }
  }

  syncWelcomeUi() {
    if (!this.welcomeEl) return;
    const classic = this.classicMode;
    this.welcomeSigBtn?.classList.toggle('active', !classic);
    this.welcomeSigBtn?.setAttribute('aria-pressed', classic ? 'false' : 'true');
    this.welcomeClassicBtn?.classList.toggle('active', classic);
    this.welcomeClassicBtn?.setAttribute('aria-pressed', classic ? 'true' : 'false');
    if (this.welcomeDescEl) {
      this.welcomeDescEl.textContent = classic
        ? 'Classic 2D Pathing: single-plane side-view puzzles using core Blocker and Arrow signposts — no 3D depth or gear crates.'
        : 'Steer your marching column across 3D voxel fortifications using directional signs, blockers, and tactical equipment crates.';
    }
    if (this.welcomeCampaignBtn) {
      this.welcomeCampaignBtn.textContent = classic ? 'Classic Levels (5)' : 'Campaign (12)';
    }
    if (this.welcomeRecordEl) {
      const summary = formatRecordSummary(classic);
      this.welcomeRecordEl.textContent = summary;
      this.welcomeRecordEl.classList.toggle('hidden', !summary);
    }
  }

  showWelcome() {
    if (!this.welcomeEl) return;
    this.welcomeOpen = true;
    this.syncWelcomeUi();
    this.welcomeEl.classList.remove('hidden');
    this.setPaused(true);
    this.welcomePlayBtn?.focus();
  }

  dismissWelcome({ start = true } = {}) {
    if (!this.welcomeOpen) return;
    this.welcomeOpen = false;
    this.welcomeEl?.classList.add('hidden');
    if (start) this.setPaused(false);
  }

  activeHint() {
    return this.classicMode ? CLASSIC_HINT : DEFAULT_HINT;
  }

  async start() {
    const opts = readStartupOptions();
    const settings = urlSettings.read();
    this.classicMode = Boolean(settings.classic || opts.classicAlias);
    this.hud.setClassicMode(this.classicMode);
    if (opts.classicAlias && !settings.classic) {
      urlSettings.write({ classic: true });
    }

    const speedIdx = SPEEDS.indexOf(settings.speed);
    if (speedIdx > 0) {
      this.speedIndex = speedIdx;
      this.hud.setSpeed(SPEEDS[this.speedIndex]);
    }
    if (settings.iso) {
      this.iso = true;
      this.renderer.setIsometric(true);
      this.hud.setIso(true);
    }

    let level = null;
    let warning = null;
    try {
      if (opts.levelData) level = decodeLevelHash(opts.levelData);
      else if (opts.levelUrl) level = await loadLevel(new URL(opts.levelUrl, location.href));
      else if (opts.campaign !== null) {
        const n = Number(opts.campaign);
        const maxLen = this.classicMode ? CLASSIC_LEVEL_COUNT : CAMPAIGN_LENGTH;
        if (!Number.isInteger(n) || n < 1 || n > maxLen) {
          throw new Error(`campaign must be a number between 1 and ${maxLen}`);
        }
        level = this.classicMode ? buildClassicLevel(n - 1) : buildCampaignLevel(n - 1);
      } else if (this.classicMode) {
        level = buildClassicLevel(0);
      }
    } catch (err) {
      console.error(err);
      warning = `Could not load the requested level: ${err.message}. Loaded the default level instead.`;
    }
    this.level =
      level || (this.classicMode ? buildClassicLevel(0) : await loadLevel(DEFAULT_LEVEL_URL));

    const bypassWelcome =
      opts.edit ||
      opts.autostart ||
      Boolean(opts.levelUrl || opts.levelData || opts.campaign !== null);

    if (opts.edit) this.openEditor({ syncUrl: false });
    else {
      this.reset();
      if (!bypassWelcome) this.showWelcome();
    }
    if (warning) this.notify(warning, 8000);
    this.renderer.gl.setAnimationLoop((t) => this.loop(t));
  }

  notify(text, ms = 3000) {
    if (this.mode === MODE.EDIT) this.editor.setStatus(text);
    else this.hud.showToast(text, ms);
  }

  reset({ keepCamera = false } = {}) {
    const effectiveLevel = applyDifficultyToLevel(this.level, this.difficultyConfig);
    this.world = buildWorld(effectiveLevel);
    this.sim = new Simulation(this.world, effectiveLevel);
    this.renderer.setWorld(this.world, { resetCamera: !keepCamera });
    this.renderer.setupLevel(this.sim);
    this.accumulator = 0;
    this.ended = false;
    this.paused = false;
    this.signDir = this.sim.spawn.dir;
    this.hud.hideEnd();
    this.hud.setPaused(false);
    this.hud.setHint(this.activeHint());
    if (!this.welcomeOpen) {
      this.hud.showToast(this.level.description || `Level: ${this.level.name}`, 6000);
    }
  }

  // ---- modes ----------------------------------------------------------------------

  /** Switch between Signature 3D and Classic 2D Pathing modes. */
  async setClassicMode(on) {
    const next = !!on;
    if (next === this.classicMode && this.mode === MODE.PLAY) return;
    this.classicMode = next;
    this.hud.setClassicMode(this.classicMode);
    this.selectTool(null);
    urlSettings.write({ classic: this.classicMode, campaign: null, level: null, edit: false });
    const level = this.classicMode ? buildClassicLevel(0) : await loadLevel(DEFAULT_LEVEL_URL);
    this.playLevel(level, { keepCamera: false, syncUrl: false });
  }

  /** Play any (validated) level object — used by the designer's Play button. */
  playLevel(level, { keepCamera = false, syncUrl = true } = {}) {
    this.level = level;
    this.mode = MODE.PLAY;
    this.dismissWelcome({ start: false });
    this.toggleMenu(false);
    this.toggleHelp(false);
    this.editor.close();
    this.hud.setVisible(true);
    this.hud.setHint(this.activeHint());
    this.reset({ keepCamera });
    if (syncUrl) {
      const c = (level && level.classic) || (level && level.campaign);
      if (c && Number.isInteger(c.index)) {
        urlSettings.write({
          campaign: c.index + 1,
          level: null,
          edit: false,
          classic: this.classicMode,
        });
      } else {
        urlSettings.write({ campaign: null, edit: false, classic: this.classicMode });
      }
    }
  }

  openEditor({ syncUrl = true } = {}) {
    if (this.mode === MODE.EDIT) return;
    this.dismissWelcome({ start: false });
    this.toggleMenu(false);
    this.toggleHelp(false);
    this.mode = MODE.EDIT;
    this.selectTool(null);
    this.renderer.setCursor(null);
    this.renderer.setSignPreview(null);
    this.hud.setVisible(false);
    this.editor.open(this.level, { keepCamera: !!this.sim });
    if (syncUrl) urlSettings.write({ edit: true });
  }
  /** Index of the next level in the current progression (Classic 2D or Signature Campaign), or null. */
  get nextCampaignIndex() {
    if (this.classicMode && this.level && this.level.classic) {
      const cl = this.level.classic;
      return cl.index + 1 < CLASSIC_LEVEL_COUNT ? cl.index + 1 : null;
    }
    const c = this.level && this.level.campaign;
    if (!c || !Number.isInteger(c.index)) return null;
    return c.index + 1 < CAMPAIGN_LENGTH ? c.index + 1 : null;
  }
  /** Play a level of the active progression (Classic 2D or Signature Campaign, 0-based). */
  startCampaign(index = 0) {
    this.playLevel(this.classicMode ? buildClassicLevel(index) : buildCampaignLevel(index));
  }
  playNextCampaignLevel() {
    const next = this.nextCampaignIndex;
    if (next === null) {
      this.hud.showToast(
        this.classicMode
          ? 'All 5 Classic 2D levels cleared — well marched!'
          : 'That was the last campaign level — the tower is yours!',
        3000
      );
      return;
    }
    this.startCampaign(next);
  }

  // ---- frame ----------------------------------------------------------------------

  loop(now) {
    const frameDt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    if (this._xrSession) this._xrSession.update(frameDt);

    const editing = this.mode === MODE.EDIT;
    const sim = editing ? this.editor.sim : this.sim;
    const world = editing ? this.editor.world : this.world;

    if (!editing) {
      if (!this.paused) this.accumulator += frameDt * SPEEDS[this.speedIndex];
      let steps = 0;
      while (this.accumulator >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
        sim.step(FIXED_DT);
        this.accumulator -= FIXED_DT;
        steps++;
      }
      if (steps === MAX_STEPS_PER_FRAME) this.accumulator = 0; // drop backlog instead of spiralling
    }

    if (world) this.renderer.syncWorld(world);
    if (sim) {
      this.renderer.syncUnits(sim);
      this.renderer.consumeEvents(sim.events);
      sim.events.length = 0;
    }
    this.renderer.update(frameDt);
    this.renderer.render();

    if (editing || !sim) return;
    this.hud.update(sim, (tool) => sim.budgetFor(tool.kind, tool.key));
    if (sim.status !== GAME_STATUS.PLAYING && !this.ended) {
      this.ended = true;
      this.selectTool(null);
      let bestTime = null;
      let isNewBest = false;
      if (sim.status === GAME_STATUS.WON) {
        const key = this.level?.name || 'level';
        const rec = saveLevelRecord(this.classicMode, key, sim.time);
        bestTime = rec.bestTime;
        isNewBest = rec.isNewBest;
      }
      this.hud.showEnd(sim.status, sim, {
        hasNext: this.nextCampaignIndex !== null,
        bestTime,
        isNewBest,
      });
    }
  }

  // ---- player interaction -------------------------------------------------

  selectTool(id) {
    this.tool = id ? TOOLS.find((t) => t.id === id) || null : null;
    this.hud.setTool(this.tool ? this.tool.id : null);
    if (this.mode === MODE.PLAY) this.onHover(this.hover);
  }

  /** Rotate the facing given to the next sign: clockwise for positive steps (flips E/W in 2D Classic). */
  rotateSignDir(steps = 1) {
    if (this.world && this.world.d === 1) {
      this.signDir = turnAround(this.signDir);
    } else {
      this.signDir = steps < 0 ? turnLeft(this.signDir) : turnRight(this.signDir);
    }
    this.hud.showToast(`Next sign faces ${DIR_LABELS[this.signDir]}.`, 1200);
    this.onHover(this.hover);
  }

  /**
   * The walkable cell an item would go on for this hit: the air cell on top of a floor voxel, the
   * cell a troop stands in (so crowded areas can still be managed), or a placed sign's cell.
   */
  floorCellFromHit(hit) {
    if (!hit || !this.sim) return null;
    if (hit.type === 'voxel') return hit.normal.y > 0.5 ? hit.adjacent : null;
    if (hit.type === 'unit')
      return hit.batch === 'troops' && hit.unit && hit.unit.alive ? { ...hit.unit.cell } : null;
    if (hit.type === 'sign') {
      const s = this.sim.signById(hit.id);
      return s ? s.cell : null;
    }
    return null;
  }

  findTroopFromHit(hit) {
    if (!hit || !this.sim) return null;
    if (hit.type === 'unit') {
      const u = hit.unit;
      return hit.batch === 'troops' && u && u.alive && u.team === TEAM.PLAYER ? u : null;
    }
    if (hit.type === 'voxel')
      return this.sim.troopAt(hit.adjacent, TEAM.PLAYER) || this.sim.troopAt(hit.cell, TEAM.PLAYER);
    return null;
  }

  /** Any sign under the cursor (either team): hit directly, or standing on the cell that was hit. */
  signFromHit(hit) {
    if (!hit || !this.sim) return null;
    if (hit.type === 'sign') return this.sim.signById(hit.id);
    const cell = this.floorCellFromHit(hit);
    return cell ? this.sim.signAt(cell) : null;
  }

  /** A sign under the cursor the player owns (and may rotate / pick up). */
  ownSignFromHit(hit) {
    const s = this.signFromHit(hit);
    return s && s.team === TEAM.PLAYER ? s : null;
  }

  signSummary(sign) {
    const facing = sign.def.directional ? ` facing ${DIR_LABELS[sign.dir]}` : '';
    return `${sign.def.label}${facing}`;
  }
  /** "Builder — 7 planks left" / "Builder (paused) — 7 planks left" for a troop with an active or paused role. */
  roleSummary(troop) {
    const role = troop.role || (troop.suspended && troop.suspended.role);
    if (!role) return '';
    const data = troop.role ? troop.roleData : troop.suspended.data;
    const progress = role.progress ? ` — ${role.progress(data)}` : '';
    return `${role.label}${troop.role ? '' : ' (paused)'}${progress}`;
  }

  onHover(hit) {
    if (this.mode === MODE.EDIT) {
      this.editor.onHover(hit);
      return;
    }
    this.hover = hit;
    this.renderer.setSignPreview(null); // re-shown below when a sign is about to be planted
    const sim = this.sim;
    if (!hit || !sim || sim.status !== GAME_STATUS.PLAYING) {
      this.renderer.setCursor(null);
      this.hud.setHint(this.activeHint());
      return;
    }
    const sign = this.signFromHit(hit);
    const own = !!sign && sign.team === TEAM.PLAYER;
    const cell = this.floorCellFromHit(hit);

    const palette = this.renderer.themePalette;
    if (!this.tool) {
      const worker = this.findTroopFromHit(hit);
      if (worker && (worker.role || worker.suspended)) {
        this.renderer.setCursor(worker.cell, palette.cursorWarn);
        this.hud.setHint(
          `Troop #${worker.id}: ${this.roleSummary(worker)} — right-click or shift-click ${worker.role ? 'pauses' : 'resumes'} it`
        );
      } else if (sign) {
        this.renderer.setCursor(sign.cell, own ? palette.cursorWarn : palette.cursorBad);
        this.hud.setHint(
          own
            ? `${this.signSummary(sign)} — ${describeSign(sign.kind, sign.dir)}. Q / wheel rotates, right-click or shift-click picks it up`
            : `Enemy ${this.signSummary(sign)} — steers the enemy column only`
        );
      } else {
        this.renderer.setCursor(null);
        this.hud.setHint(this.activeHint());
      }
      return;
    }

    const label = this.tool.label;
    if (this.tool.kind === 'crate') {
      if (cell) {
        const ok = sim.canPlaceCrate(this.tool.key, cell);
        this.renderer.setCursor(cell, ok ? palette.cursorOk : palette.cursorBad);
        this.hud.setHint(ok ? `Place ${label} here` : `Can't place ${label} here`);
      } else {
        this.renderer.setCursor(null);
        this.hud.setHint(
          `Click the top of a floor voxel (or a troop standing on it) to drop a ${label}`
        );
      }
    } else if (this.tool.kind === 'sign') {
      const def = SIGNS[this.tool.key];
      if (sign) {
        if (own && sign.kind === this.tool.key && sign.def.directional) {
          this.renderer.setCursor(sign.cell, palette.cursorWarn);
          this.hud.setHint(
            `Click or wheel to rotate this ${this.signSummary(sign)}; right-click or shift-click picks it up`
          );
        } else if (own) {
          this.renderer.setCursor(sign.cell, palette.cursorBad);
          this.hud.setHint(`${sign.def.label} here — right-click or shift-click to pick it up`);
        } else {
          this.renderer.setCursor(sign.cell, palette.cursorBad);
          this.hud.setHint(`Enemy ${sign.def.label} here — it is part of the level`);
        }
      } else if (cell) {
        const ok = sim.canPlaceSign(this.tool.key, cell);
        this.renderer.setCursor(cell, ok ? palette.cursorOk : palette.cursorBad);
        this.renderer.setSignPreview(this.tool.key, cell, this.signDir, ok);
        const facing = def.directional
          ? ` facing ${DIR_LABELS[this.signDir]} (Q / wheel rotates)`
          : '';
        this.hud.setHint(
          ok
            ? `Place ${label} here${facing} — ${describeSign(this.tool.key, this.signDir)}`
            : `Can't place ${label} here`
        );
      } else {
        this.renderer.setCursor(null);
        this.hud.setHint(
          `Click the top of a floor voxel (or a troop standing on it) to plant a ${label}`
        );
      }
    }
  }

  onClick(hit, e) {
    if (this.mode === MODE.EDIT) {
      this.editor.onClick(hit, e);
      return;
    }
    if (this.menuOpen || this.helpOpen || this.welcomeOpen) return;
    const sim = this.sim;
    if (!hit || !sim || sim.status !== GAME_STATUS.PLAYING) return;
    if (e && e.shiftKey) {
      if (!this.toggleRoleFromHit(hit)) this.pickUpSign(hit);
      return;
    }
    if (!this.tool) {
      this.hud.showToast(
        `Select a tool first (keys ${HOTKEY_RANGE}). Right-click or shift-click a sign to pick it up.`,
        2000
      );
      return;
    }
    const cell = this.floorCellFromHit(hit);
    let placed = false;
    if (this.tool.kind === 'crate') {
      if (cell) placed = sim.placeCrate(this.tool.key, cell);
      if (!placed) this.hud.showToast(`Can't place a ${this.tool.label} there.`, 1500);
    } else if (this.tool.kind === 'sign') {
      const sign = this.signFromHit(hit);
      if (sign) {
        if (sign.team !== TEAM.PLAYER)
          this.hud.showToast('That is an enemy sign — it belongs to the level.', 2000);
        else if (sign.kind === this.tool.key && sign.def.directional) {
          if (this.world && this.world.d === 1) sign.dir = turnAround(sign.dir);
          else sim.rotateSign(sign, 1);
        } else
          this.hud.showToast(
            `There is already a ${sign.def.label} here — right-click or shift-click to pick it up.`,
            2000
          );
      } else if (cell) {
        placed = sim.placeSign(this.tool.key, cell, this.signDir);
        if (!placed) this.hud.showToast(`Can't plant a ${this.tool.label} there.`, 1500);
      } else {
        this.hud.showToast('Click the top of a floor voxel to plant a sign.', 1500);
      }
    }
    if (placed && sim.budgetFor(this.tool.kind, this.tool.key) <= 0) this.selectTool(null);
    this.onHover(hit);
  }

  onRightClick(hit) {
    if (this.mode === MODE.EDIT) {
      this.editor.onRightClick(hit);
      return;
    }
    if (this.menuOpen || this.helpOpen || this.welcomeOpen) return;
    if (!this.toggleRoleFromHit(hit)) this.pickUpSign(hit);
  }
  /**
   * Right-click / shift-click on a troop with a job: pause it (it marches on, keeping its
   * planks) or resume a paused one. Returns false when there was no such troop under the cursor.
   */
  toggleRoleFromHit(hit) {
    const sim = this.sim;
    if (!hit || !sim || sim.status !== GAME_STATUS.PLAYING) return false;
    const troop = this.findTroopFromHit(hit);
    if (!troop || !(troop.role || troop.suspended)) return false;
    const result = sim.toggleRole(troop);
    if (result)
      this.hud.showToast(`Troop #${troop.id}: ${this.roleSummary(troop)} — ${result}.`, 1500);
    else this.hud.showToast(`Can't change troop #${troop.id}'s job right now.`, 1500);
    this.onHover(hit);
    return true;
  }

  /**
   * Mouse wheel: rotates the sign under the cursor (with no tool or a sign tool selected) or the
   * facing of the next sign (with a directional sign tool selected). Otherwise it zooms.
   */
  onWheel(hit, steps) {
    if (this.mode === MODE.EDIT) return this.editor.onWheel(hit, steps);
    const sim = this.sim;
    if (!sim || sim.status !== GAME_STATUS.PLAYING) return false;
    const sign = this.ownSignFromHit(hit);
    if (sign && sign.def.directional && (!this.tool || this.tool.kind === 'sign')) {
      if (steps) {
        if (this.world && this.world.d === 1) sign.dir = turnAround(sign.dir);
        else sim.rotateSign(sign, steps);
        this.onHover(hit);
      }
      return true;
    }
    if (this.tool && this.tool.kind === 'sign' && SIGNS[this.tool.key].directional) {
      if (steps) this.rotateSignDir(steps);
      return true;
    }
    return false;
  }

  /** Signs go back to the inventory at no cost. */
  pickUpSign(hit) {
    const sim = this.sim;
    if (!hit || !sim || sim.status !== GAME_STATUS.PLAYING) return;
    const sign = this.signFromHit(hit);
    if (!sign) {
      this.hud.showToast('No sign there to pick up.', 1500);
      return;
    }
    if (sign.team !== TEAM.PLAYER) {
      this.hud.showToast('Enemy signs cannot be picked up.', 1500);
      return;
    }
    sim.pickUpSign(sign);
    this.signDir = sign.dir; // re-placing it keeps the facing unless you rotate
    this.hud.showToast(`${sign.def.label} returned to inventory.`, 1500);
    this.onHover(hit);
  }

  onKey(e) {
    if (this.mode === MODE.EDIT) {
      if (this.editor.onKey(e)) return;
      if (e.code === 'KeyI') this.toggleIso();
      if (e.code === 'KeyV') this.renderer.resetView();
      return;
    }
    if (e.key === '?') {
      e.preventDefault();
      this.toggleHelp(!this.helpOpen);
      return;
    }
    if (this.helpOpen) {
      if (e.code === 'Escape') this.toggleHelp(false);
      return;
    }
    if (this.welcomeOpen) {
      if (e.code === 'Escape') {
        this.dismissWelcome();
      } else if (e.code === 'Enter' || e.code === 'Space') {
        if (document.activeElement === this.welcomeEl || document.activeElement === document.body) {
          e.preventDefault();
          this.dismissWelcome();
        }
      }
      return;
    }
    if (this.menuOpen) {
      // While the menu is up only its own shortcuts answer.
      switch (e.code) {
        case 'Escape':
        case 'KeyM':
          this.toggleMenu(false);
          break;
        case 'KeyR':
          this.toggleMenu(false);
          this.reset({ keepCamera: true });
          break;
        case 'KeyC':
          this.toggleMenu(false);
          this.startCampaign();
          break;
        case 'KeyE':
          this.toggleMenu(false);
          this.openEditor();
          break;
        default:
          break;
      }
      return;
    }
    const tool = TOOLS.find((t) => t.hotkey && t.hotkey === e.key);
    if (tool) {
      if (
        this.classicMode &&
        (tool.kind !== 'sign' || (tool.key !== 'blocker' && tool.key !== 'arrow'))
      ) {
        return;
      }
      this.selectTool(this.tool && this.tool.id === tool.id ? null : tool.id);
      return;
    }
    switch (e.code) {
      case 'Escape':
        if (this.hud.hasOpenPopout()) this.hud.closePopouts();
        else if (this.tool) this.selectTool(null);
        else this.togglePause();
        break;
      case 'Space':
        e.preventDefault();
        this.togglePause();
        break;
      case 'KeyF':
        this.cycleSpeed();
        break;
      case 'KeyI':
        this.toggleIso();
        break;
      case 'KeyV':
        this.renderer.resetView();
        break;
      case 'KeyR':
        this.reset({ keepCamera: true });
        break;
      case 'KeyE':
        this.openEditor();
        break;
      case 'KeyM':
        this.toggleMenu(true);
        break;
      case 'KeyC':
        this.startCampaign();
        break;
      case 'KeyN':
        if (this.ended && this.sim && this.sim.status === GAME_STATUS.WON)
          this.playNextCampaignLevel();
        break;
      case 'KeyQ': {
        // Rotate the sign under the cursor when there is one, else the next sign's facing.
        const sign = this.ownSignFromHit(this.hover);
        if (this.sim && sign && sign.def.directional && (!this.tool || this.tool.kind === 'sign')) {
          if (this.world && this.world.d === 1) sign.dir = turnAround(sign.dir);
          else this.sim.rotateSign(sign, 1);
          this.onHover(this.hover);
        } else {
          this.rotateSignDir(1);
        }
        break;
      }
      default:
        break;
    }
  }

  togglePause() {
    this.setPaused(!this.paused);
  }

  setPaused(paused) {
    this.paused = paused;
    this.hud.setPaused(paused);
  }

  /** The menu holds the assault while it is open and restores the previous pause state on close. */
  toggleMenu(open = !this.menuOpen) {
    if (open === this.menuOpen) {
      this.hud.setMenuOpen(open);
      return;
    }
    this.menuOpen = open;
    if (open) {
      this.pausedBeforeMenu = this.paused;
      this.setPaused(true);
    } else {
      this.setPaused(this.pausedBeforeMenu);
    }
    this.hud.setMenuOpen(open);
  }

  /** Help / Shortcuts modal also pauses active gameplay while open. */
  toggleHelp(open = !this.helpOpen) {
    if (open === this.helpOpen) {
      this.hud.setHelpOpen(open);
      return;
    }
    this.helpOpen = open;
    if (!this.welcomeOpen && !this.menuOpen) {
      if (open) {
        this.pausedBeforeHelp = this.paused;
        this.setPaused(true);
      } else {
        this.setPaused(this.pausedBeforeHelp);
      }
    }
    this.hud.setHelpOpen(open);
  }

  cycleSpeed() {
    this.speedIndex = (this.speedIndex + 1) % SPEEDS.length;
    const speed = SPEEDS[this.speedIndex];
    this.hud.setSpeed(speed);
    urlSettings.write({ speed });
  }

  toggleIso() {
    this.iso = !this.iso;
    this.renderer.setIsometric(this.iso);
    this.hud.setIso(this.iso);
    urlSettings.write({ iso: this.iso });
  }
}

const game = new Game(
  document.getElementById('app'),
  document.getElementById('hud'),
  document.getElementById('editor')
);
game.start().catch((err) => {
  console.error(err);
  document.getElementById('hud').innerHTML =
    `<div class="panel" style="top:12px;left:12px">Failed to start: ${err.message}<br>` +
    'Serve this folder over HTTP (e.g. <code>npx serve .</code>) — ES modules and level fetching do not work from file://.</div>';
});

// ---- WebXR (Lazy-loaded via CognotikXR) ----------------------------------
async function enterMarchingOrdersXR(ctx = {}) {
  const { CognotikXR } = await import('cognotik-xr');
  if (typeof game.hideWelcome === 'function') game.hideWelcome();
  game.paused = false;

  const contentObjects = [game.renderer.worldGroup, game.renderer.dynamic, game.renderer.decor];
  game._xrSession = await CognotikXR.start({
    renderer: game.renderer.gl,
    scene: game.renderer.scene,
    camera: game.renderer.camera,
    controls: game.renderer.controls,
    contentObjects,
    tabletopSizeMeters: 0.9,
    simulator: Boolean(ctx.simulator),
    hud: {
      controls: [
        {
          id: 'pause',
          label: 'Play/Pause',
          onClick: () => {
            game.paused = !game.paused;
          },
        },
        { id: 'speed', label: 'Speed', onClick: () => game.cycleSpeed() },
        { id: 'reset', label: 'Reset', onClick: () => game.reset({ keepCamera: true }) },
        { id: 'next', label: 'Next', onClick: () => game.playNextCampaignLevel() },
      ],
    },
    onSessionEnd: () => {
      game._xrSession = null;
    },
  });
  return game._xrSession;
}

if (window.CognotikGameBar && typeof window.CognotikGameBar.registerXR === 'function') {
  window.CognotikGameBar.registerXR({
    enter: enterMarchingOrdersXR,
    exit: () => game._xrSession && game._xrSession.end(),
  });
}
document.addEventListener('cognotik:xrrequest', (ev) => {
  enterMarchingOrdersXR((ev && ev.detail) || {}).catch((err) =>
    console.warn('[marching-orders XR]', err)
  );
});

// Standardized read-only playtest observation adapter (visible state only; no cheating)
window.__cognotikPlaytest = Object.freeze({
  version: 1,
  gameId: 'marching-orders',
  getConfig() {
    const diffId = game.difficultyInfo?.id || game.difficultySync?.get() || DEFAULT_DIFFICULTY;
    const params = new URLSearchParams();
    if (diffId && diffId !== DEFAULT_DIFFICULTY) params.set('difficulty', diffId);
    if (game.classicMode) params.set('classic', '1');
    const sp = new URLSearchParams(window.location.search);
    const seed = sp.get('seed');
    if (seed) params.set('seed', seed);
    const campaign = sp.get('campaign');
    if (campaign) params.set('campaign', campaign);
    const qs = params.toString();
    const cfg = game.difficultyConfig || {};
    return {
      difficultyId: diffId,
      levelOrMode: game.classicMode
        ? `classic:${game.level?.title || 'L1'}`
        : game.level?.title || 'tutorial',
      seed: seed || undefined,
      params: {
        troopSpeedScale: cfg.troopSpeedScale,
        spawnRateScale: cfg.spawnRateScale,
        reinforcementScale: cfg.reinforcementScale,
        requiredScale: cfg.requiredScale,
        enemyHpScale: cfg.enemyHpScale,
        extraSigns: cfg.extraSigns,
      },
      shareUrl: qs ? `../../index.html?${qs}` : '../../index.html',
    };
  },
  getPhase() {
    if (game.welcomeOpen) return 'title';
    const sim = game.sim;
    if (!sim) return 'title';
    if (sim.status === GAME_STATUS.WON) return 'won';
    if (sim.status === GAME_STATUS.LOST) return 'lost';
    if (game.paused) return 'paused';
    return 'playing';
  },
  getMetrics() {
    const sim = game.sim;
    if (!sim) {
      return { score: 0, elapsedMs: 0, lives: 0, moves: 0, progress: 0, mistakes: 0 };
    }
    const req = Math.max(1, sim.objective?.required ?? 1);
    const saved = sim.saved ?? 0;
    const lost = sim.lost ?? 0;
    const activePlayer = sim.countTroops(TEAM.PLAYER);
    const remaining = (sim.spawn?.pool ?? 0) + activePlayer;
    const placed = (sim.signs?.length ?? 0) + (sim.crates?.length ?? 0);
    const progress = Math.max(0, Math.min(1, saved / req));
    const score = saved * 100 + Math.max(0, activePlayer) * 10 - lost * 25;
    return {
      score: Math.max(0, score),
      elapsedMs: Math.round((sim.time ?? 0) * 1000),
      lives: remaining,
      moves: placed,
      progress,
      mistakes: lost,
      custom: {
        saved,
        required: req,
        lost,
        pool: sim.spawn?.pool ?? 0,
        activeTroops: activePlayer,
        guardsAlive: sim.guards?.length ?? 0,
      },
    };
  },
  getVisibleState() {
    const canvas = game.renderer?.gl?.domElement;
    const rect = canvas ? canvas.getBoundingClientRect() : { x: 0, y: 0, width: 0, height: 0 };
    const sim = game.sim;
    const toolsAvailable = TOOLS.filter((t) => {
      if (!sim) return false;
      const bag = t.kind === 'crate' ? sim.budget.crates : sim.budget.signs;
      return (bag[t.key] ?? 0) > 0;
    }).map((t) => ({ id: t.id, kind: t.kind, key: t.key, hotkey: t.hotkey }));
    return {
      canvasRect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      mode: game.mode,
      classicMode: game.classicMode,
      selectedTool: game.tool ? game.tool.id : null,
      speed: SPEEDS[game.speedIndex] ?? 1,
      toolsAvailable,
      troopCount: sim ? sim.countTroops(TEAM.PLAYER) : 0,
      guardCount: sim ? sim.guards.length : 0,
      saved: sim ? sim.saved : 0,
      required: sim?.objective?.required ?? 1,
      lost: sim ? sim.lost : 0,
      signsPlaced: sim ? sim.signs.length : 0,
      cratesPlaced: sim ? sim.crates.length : 0,
    };
  },
});
