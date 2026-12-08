// ThemeCAD theme module for Marching Orders — open in https://pcad.cognotik.com/
// or solve directly with: npm run solve:theme
export default {
  project: 'Marching Orders',

  output: {
    css: 'tokens.css',
    manifest: 'themes.js',
    prefix: 'color-',
    format: 'oklch',
    scope: ':root',
    switchMode: ['attribute'],
    defaultTheme: 'mainMenu',
    fallback: false,
  },

  pcad: `# Marching Orders — perceptual OKLab color system
# 8 Canonical Core Cognotik themes + 14 Core UI Tokens + 3D battlefield scene lighting & cursors.
space oklab
units none deg
gamut srgb

var canvasL    = 0.22  locked
var canvasC    = 0.025 locked
var canvasH    = 255   locked
var brandL     = 0.86  locked
var brandC     = 0.14  locked
var brandH     = 88    locked
var stepL      = 0.05  locked
var hoverStep  = -0.06 locked
var textL      = 0.94  locked
var mutedL     = 0.78  locked
var borderL    = 0.58  locked
var accentC    = 0.14  locked
var onBrandL   = 0.18  locked
var onAccentL  = 0.18  locked
var statusL    = 0.80  locked

# orientation references (not exported)
point readingGray at oklch(88% 0.02 250)   orientation
point dangerRef   at oklch(78% 0.16 25)    orientation
point warningRef  at oklch(82% 0.15 82)    orientation
point successRef  at oklch(80% 0.15 148)   orientation

# 3D scene lighting anchors (tuned per theme)
point sceneSky    at oklch(90% 0.04 252)   anchor
point sceneGround at oklch(36% 0.03 68)    anchor
point sceneSun    at oklch(99% 0.01 90)    anchor

# primary tokens
point canvas      at oklch(22% 0.025 255)  derived
point brand       at oklch(86% 0.14 88)    derived

# 14 Core UI Tokens (derived)
point surface1    at oklch(27% 0.025 262)  derived
point surface2    at oklch(32% 0.025 268)  derived
point text        at oklch(94% 0.02 250)   derived
point textMuted   at oklch(78% 0.02 250)   derived
point border      at oklch(58% 0.06 88)    derived
point brandHover  at oklch(80% 0.14 88)    derived
point accent      at oklch(82% 0.14 258)   derived
point onAccent    at oklch(18% 0.02 258)   derived
point link        at oklch(84% 0.14 88)    derived
point success     at oklch(80% 0.15 148)   derived
point warning     at oklch(82% 0.15 82)    derived
point danger      at oklch(78% 0.16 25)    derived

# game-specific UI & 3D cursor tokens
point onBrand     at oklch(18% 0.02 88)    derived
point cursorOk    at oklch(84% 0.16 146)   derived
point cursorWarn  at oklch(86% 0.15 88)    derived
point cursorBad   at oklch(76% 0.17 26)    derived

# anchor targets
L canvas = canvasL weight 0.6
C canvas = canvasC weight 6
H canvas = canvasH weight 5
L brand  = brandL  weight 0.6
C brand  = brandC  weight 4
H brand  = brandH  weight 5

# strict sRGB gamut enforcement on all exported tokens
gamut canvas      <= 0 weight 30
gamut brand       <= 0 weight 30
gamut surface1    <= 0 weight 30
gamut surface2    <= 0 weight 30
gamut text        <= 0 weight 30
gamut textMuted   <= 0 weight 30
gamut border      <= 0 weight 30
gamut brandHover  <= 0 weight 30
gamut accent      <= 0 weight 30
gamut onAccent    <= 0 weight 30
gamut onBrand     <= 0 weight 30
gamut link        <= 0 weight 30
gamut success     <= 0 weight 30
gamut warning     <= 0 weight 30
gamut danger      <= 0 weight 30
gamut sceneSky    <= 0 weight 30
gamut sceneGround <= 0 weight 30
gamut sceneSun    <= 0 weight 30
gamut cursorOk    <= 0 weight 30
gamut cursorWarn  <= 0 weight 30
gamut cursorBad   <= 0 weight 30

# chromatic surface ramp
dL canvas surface1   = stepL weight 2.5
dL surface1 surface2 = stepL weight 2.5
distance canvas surface1   >= 0.04 weight 5
distance surface1 surface2 >= 0.04 weight 5
dH canvas surface1   = 8 weight 0.5
dH surface1 surface2 = 8 weight 0.5
lock C canvas surface1 surface2 weight 1.0

# reading family
lock H readingGray text textMuted
lock C readingGray text textMuted weight 1.5
L text      = textL  weight 0.3
L textMuted = mutedL weight 0.3
contrast text canvas        >= 7   weight 5
contrast text surface1      >= 5.5 weight 4
contrast text surface2      >= 4.5 weight 4
contrast textMuted canvas   >= 4.5 weight 4
contrast textMuted surface1 >= 4   weight 3
contrast textMuted surface2 >= 3.5 weight 3

# borders, brand, brandHover, link, accent
lock H brand border weight 1.2
C border = 0.08 weight 1.2
L border = borderL weight 0.3
contrast border canvas >= 3 weight 3

contrast brand canvas >= 4.5 weight 4
dL brand brandHover = hoverStep weight 2
lock H brand brandHover weight 2
lock C brand brandHover weight 0.8
contrast brandHover canvas >= 4 weight 3

lock H brand link
lock L brand link weight 0.5
lock C brand link weight 0.5
contrast link canvas   >= 4.5 weight 4
contrast link surface1 >= 4   weight 3

dH brand accent = 170 weight 2
lock L brand accent weight 0.4
C accent = accentC weight 2
contrast accent canvas >= 4.5 weight 4

# onBrand & onAccent foregrounds
lock H brand onBrand weight 0.4
C onBrand = 0.015 weight 1.0
L onBrand = onBrandL weight 0.3
contrast onBrand brand >= 4.5 weight 5

lock H accent onAccent weight 0.4
C onAccent = 0.015 weight 1.0
L onAccent = onAccentL weight 0.3
contrast onAccent accent >= 4.5 weight 5

# semantic status & 3D cursor tokens
lock H dangerRef danger
L danger = statusL weight 0.4
C danger = 0.15 weight 2
contrast danger canvas >= 4.5 weight 4

lock H warningRef warning
L warning = statusL weight 0.4
C warning = 0.14 weight 2
contrast warning canvas >= 4.5 weight 4

lock H successRef success
L success = statusL weight 0.4
C success = 0.14 weight 2
contrast success canvas >= 4.5 weight 4

lock H successRef cursorOk
L cursorOk = statusL weight 0.4
C cursorOk = 0.16 weight 2
contrast cursorOk canvas >= 4.5 weight 4

lock H warningRef cursorWarn
L cursorWarn = statusL weight 0.4
C cursorWarn = 0.15 weight 2
contrast cursorWarn canvas >= 4.5 weight 4

lock H dangerRef cursorBad
L cursorBad = statusL weight 0.4
C cursorBad = 0.16 weight 2
contrast cursorBad canvas >= 4.5 weight 4

# ---- 8 Canonical Core Themes --------------------------------------------

theme mainMenu {
  var canvasL   = 0.22
  var canvasC   = 0.025
  var canvasH   = 255
  var brandL    = 0.86
  var brandC    = 0.14
  var brandH    = 88
  var stepL     = 0.05
  var hoverStep = -0.06
  var textL     = 0.94
  var mutedL    = 0.78
  var borderL   = 0.58
  var accentC   = 0.14
  var onBrandL  = 0.18
  var onAccentL = 0.18
  var statusL   = 0.80
  sceneSky    at oklch(90% 0.04 252)
  sceneGround at oklch(36% 0.03 68)
  sceneSun    at oklch(99% 0.01 90)
  canvas      at oklch(22% 0.025 255)
  brand       at oklch(86% 0.14 88)
  readingGray at oklch(88% 0.02 250)
  surface1    at oklch(27% 0.025 262)
  surface2    at oklch(32% 0.025 268)
  text        at oklch(94% 0.02 250)
  textMuted   at oklch(78% 0.02 250)
  border      at oklch(58% 0.08 88)
  brandHover  at oklch(80% 0.14 88)
  accent      at oklch(82% 0.14 258)
  onAccent    at oklch(18% 0.015 258)
  onBrand     at oklch(18% 0.015 88)
  link        at oklch(84% 0.14 88)
}

theme newGame {
  var canvasL   = 0.93
  var canvasC   = 0.018
  var canvasH   = 245
  var brandL    = 0.45
  var brandC    = 0.14
  var brandH    = 252
  var stepL     = -0.05
  var hoverStep = -0.06
  var textL     = 0.20
  var mutedL    = 0.42
  var borderL   = 0.50
  var accentC   = 0.13
  var onBrandL  = 0.96
  var onAccentL = 0.96
  var statusL   = 0.46
  sceneSky    at oklch(97% 0.02 240)
  sceneGround at oklch(62% 0.04 82)
  sceneSun    at oklch(100% 0.005 90)
  canvas      at oklch(93% 0.018 245)
  brand       at oklch(45% 0.14 252)
  readingGray at oklch(26% 0.02 250)
  surface1    at oklch(88% 0.018 253)
  surface2    at oklch(83% 0.018 261)
  text        at oklch(20% 0.02 250)
  textMuted   at oklch(42% 0.02 250)
  border      at oklch(50% 0.08 252)
  brandHover  at oklch(39% 0.14 252)
  accent      at oklch(45% 0.13 62)
  onAccent    at oklch(96% 0.015 62)
  onBrand     at oklch(96% 0.015 252)
  link        at oklch(45% 0.14 252)
  danger      at oklch(46% 0.15 25)
  warning     at oklch(46% 0.12 82)
  success     at oklch(46% 0.13 148)
  cursorOk    at oklch(46% 0.14 148)
  cursorWarn  at oklch(46% 0.13 82)
  cursorBad   at oklch(46% 0.16 25)
}

theme hardcoreMode {
  var canvasL   = 0.10
  var canvasC   = 0.005
  var canvasH   = 260
  var brandL    = 0.90
  var brandC    = 0.16
  var brandH    = 95
  var stepL     = 0.06
  var hoverStep = -0.06
  var textL     = 0.98
  var mutedL    = 0.86
  var borderL   = 0.78
  var accentC   = 0.15
  var onBrandL  = 0.12
  var onAccentL = 0.12
  var statusL   = 0.84
  sceneSky    at oklch(96% 0.01 260)
  sceneGround at oklch(24% 0.01 260)
  sceneSun    at oklch(100% 0 90)
  canvas      at oklch(10% 0.005 260)
  brand       at oklch(90% 0.16 95)
  readingGray at oklch(96% 0.005 260)
  surface1    at oklch(16% 0.005 268)
  surface2    at oklch(22% 0.005 276)
  text        at oklch(98% 0.005 260)
  textMuted   at oklch(86% 0.005 260)
  border      at oklch(78% 0.08 95)
  brandHover  at oklch(84% 0.16 95)
  accent      at oklch(88% 0.15 265)
  onAccent    at oklch(12% 0.01 265)
  onBrand     at oklch(12% 0.01 95)
  link        at oklch(90% 0.16 95)
  danger      at oklch(84% 0.16 25)
  warning     at oklch(86% 0.15 82)
  success     at oklch(84% 0.15 148)
  cursorOk    at oklch(86% 0.16 148)
  cursorWarn  at oklch(88% 0.16 82)
  cursorBad   at oklch(82% 0.17 25)
}

theme synthwave {
  var canvasL   = 0.25
  var canvasC   = 0.11
  var canvasH   = 305
  var brandL    = 0.80
  var brandC    = 0.16
  var brandH    = 340
  var stepL     = 0.055
  var hoverStep = -0.06
  var textL     = 0.94
  var mutedL    = 0.80
  var borderL   = 0.68
  var accentC   = 0.15
  var onBrandL  = 0.16
  var onAccentL = 0.16
  var statusL   = 0.80
  sceneSky    at oklch(84% 0.10 315)
  sceneGround at oklch(34% 0.09 290)
  sceneSun    at oklch(96% 0.04 350)
  canvas      at oklch(25% 0.11 305)
  brand       at oklch(80% 0.16 340)
  readingGray at oklch(86% 0.04 315)
  surface1    at oklch(30.5% 0.11 313)
  surface2    at oklch(36% 0.11 321)
  text        at oklch(94% 0.04 315)
  textMuted   at oklch(80% 0.04 315)
  border      at oklch(68% 0.08 340)
  brandHover  at oklch(74% 0.16 340)
  accent      at oklch(82% 0.15 150)
  onAccent    at oklch(16% 0.015 150)
  onBrand     at oklch(16% 0.015 340)
  link        at oklch(80% 0.16 340)
}

theme hydroZone {
  var canvasL   = 0.26
  var canvasC   = 0.11
  var canvasH   = 258
  var brandL    = 0.82
  var brandC    = 0.15
  var brandH    = 78
  var stepL     = 0.055
  var hoverStep = -0.06
  var textL     = 0.95
  var mutedL    = 0.82
  var borderL   = 0.70
  var accentC   = 0.14
  var onBrandL  = 0.16
  var onAccentL = 0.16
  var statusL   = 0.82
  sceneSky    at oklch(88% 0.08 232)
  sceneGround at oklch(34% 0.07 252)
  sceneSun    at oklch(98% 0.02 210)
  canvas      at oklch(26% 0.11 258)
  brand       at oklch(82% 0.15 78)
  readingGray at oklch(88% 0.04 225)
  surface1    at oklch(31.5% 0.11 266)
  surface2    at oklch(37% 0.11 274)
  text        at oklch(95% 0.04 225)
  textMuted   at oklch(82% 0.04 225)
  border      at oklch(70% 0.08 78)
  brandHover  at oklch(76% 0.15 78)
  accent      at oklch(82% 0.14 248)
  onAccent    at oklch(16% 0.015 248)
  onBrand     at oklch(16% 0.015 78)
  link        at oklch(82% 0.15 78)
}

theme jungleBiome {
  var canvasL   = 0.25
  var canvasC   = 0.07
  var canvasH   = 162
  var brandL    = 0.82
  var brandC    = 0.15
  var brandH    = 128
  var stepL     = 0.055
  var hoverStep = -0.06
  var textL     = 0.95
  var mutedL    = 0.82
  var borderL   = 0.70
  var accentC   = 0.14
  var onBrandL  = 0.16
  var onAccentL = 0.16
  var statusL   = 0.82
  sceneSky    at oklch(90% 0.06 142)
  sceneGround at oklch(34% 0.06 112)
  sceneSun    at oklch(98% 0.03 105)
  canvas      at oklch(25% 0.07 162)
  brand       at oklch(82% 0.15 128)
  readingGray at oklch(88% 0.035 145)
  surface1    at oklch(30.5% 0.07 170)
  surface2    at oklch(36% 0.07 178)
  text        at oklch(95% 0.035 145)
  textMuted   at oklch(82% 0.035 145)
  border      at oklch(70% 0.08 128)
  brandHover  at oklch(76% 0.15 128)
  accent      at oklch(82% 0.14 298)
  onAccent    at oklch(16% 0.015 298)
  onBrand     at oklch(16% 0.015 128)
  link        at oklch(82% 0.15 128)
}

theme questLog {
  var canvasL   = 0.92
  var canvasC   = 0.042
  var canvasH   = 64
  var brandL    = 0.46
  var brandC    = 0.15
  var brandH    = 28
  var stepL     = -0.05
  var hoverStep = -0.06
  var textL     = 0.22
  var mutedL    = 0.42
  var borderL   = 0.50
  var accentC   = 0.13
  var onBrandL  = 0.96
  var onAccentL = 0.96
  var statusL   = 0.46
  sceneSky    at oklch(96% 0.035 72)
  sceneGround at oklch(58% 0.06 54)
  sceneSun    at oklch(99% 0.02 78)
  canvas      at oklch(92% 0.042 64)
  brand       at oklch(46% 0.15 28)
  readingGray at oklch(28% 0.03 45)
  surface1    at oklch(87% 0.042 72)
  surface2    at oklch(82% 0.042 80)
  text        at oklch(22% 0.03 45)
  textMuted   at oklch(42% 0.03 45)
  border      at oklch(50% 0.08 28)
  brandHover  at oklch(40% 0.15 28)
  accent      at oklch(46% 0.13 198)
  onAccent    at oklch(96% 0.015 198)
  onBrand     at oklch(96% 0.015 28)
  link        at oklch(46% 0.15 28)
  danger      at oklch(46% 0.15 25)
  warning     at oklch(46% 0.12 82)
  success     at oklch(46% 0.13 148)
  cursorOk    at oklch(46% 0.14 148)
  cursorWarn  at oklch(46% 0.13 82)
  cursorBad   at oklch(46% 0.16 25)
}

theme powerUp {
  var canvasL   = 0.93
  var canvasC   = 0.04
  var canvasH   = 132
  var brandL    = 0.45
  var brandC    = 0.14
  var brandH    = 152
  var stepL     = -0.05
  var hoverStep = -0.06
  var textL     = 0.22
  var mutedL    = 0.42
  var borderL   = 0.50
  var accentC   = 0.13
  var onBrandL  = 0.96
  var onAccentL = 0.96
  var statusL   = 0.45
  sceneSky    at oklch(96% 0.035 140)
  sceneGround at oklch(58% 0.05 118)
  sceneSun    at oklch(99% 0.015 120)
  canvas      at oklch(93% 0.04 132)
  brand       at oklch(45% 0.14 152)
  readingGray at oklch(28% 0.03 140)
  surface1    at oklch(88% 0.04 140)
  surface2    at oklch(83% 0.04 148)
  text        at oklch(22% 0.03 140)
  textMuted   at oklch(42% 0.03 140)
  border      at oklch(50% 0.08 152)
  brandHover  at oklch(39% 0.14 152)
  accent      at oklch(45% 0.13 322)
  onAccent    at oklch(96% 0.015 322)
  onBrand     at oklch(96% 0.015 152)
  link        at oklch(45% 0.14 152)
  danger      at oklch(45% 0.15 25)
  warning     at oklch(45% 0.12 82)
  success     at oklch(45% 0.13 148)
  cursorOk    at oklch(45% 0.14 148)
  cursorWarn  at oklch(45% 0.13 82)
  cursorBad   at oklch(45% 0.16 25)
}

solver gauss-newton iterations 250 tolerance 1e-6`,

  preview: {
    html: `<h2>Marching Orders</h2>
<p>Tactical HUD text on <code>canvas</code>. <span class="muted">Muted reinforcement count.</span></p>
<div class="card"><b>surface1</b><div class="card"><b>surface2</b></div></div>
<p><span class="btn">Resume</span> <span class="badge">Accent</span></p>`,
    css: `body { margin: 0; padding: 20px; font: 14px/1.5 system-ui, sans-serif; background: var(--color-canvas); color: var(--color-text); }
.muted { color: var(--color-text-muted); }
.card { background: var(--color-surface-1); border: 1px solid var(--color-border); border-radius: 8px; padding: 12px; margin: 12px 0; }
.card .card { background: var(--color-surface-2); }
.btn { display: inline-block; background: var(--color-brand); color: var(--color-on-brand); border-radius: 6px; padding: 6px 12px; font-weight: 700; }
.badge { display: inline-block; background: var(--color-accent); color: var(--color-on-accent); border-radius: 6px; padding: 6px 12px; font-weight: 700; }`,
  },
};
