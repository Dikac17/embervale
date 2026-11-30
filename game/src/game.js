// EMBERVALE — the game itself: state machine, the day-night clock, hunger and
// health, building, the wolf nights, winning and losing, and the staged
// screenshot scenes. The loop is fixed-step logic over requestAnimationFrame.
import { CONFIG } from './config.js';
import { createWorld, updateWorld, addBuilding } from './world.js';
import { createPlayer, createWolf, spawnWolvesForNight, updateWolf, axeSwing, moveWithCollision } from './entities.js';
import { createInput, moveVector, consumePressed } from './input.js';
import { canAfford, placeBuilding, eatFood, buildableAt } from './crafting.js';
import { sfx, ensureAudio } from './audio.js';
import { renderGame } from './render.js';
import { mulberry32 } from './random.js';

export function createGame(canvas) {
  const params = new URLSearchParams(window.location.search);
  const shotMode = params.get('shot') || null;
  const speed = Math.max(0.25, Math.min(60, Number(params.get('speed') || 1)));
  const seed = Number(params.get('seed') || CONFIG.worldSeed);

  const game = {
    canvas,
    ctx: canvas.getContext('2d'),
    input: createInput(canvas),
    world: createWorld(seed),
    player: createPlayer(1280, 1060),
    wolves: [],
    phase: 'title',
    day: 1,
    clockSeconds: 0,
    dayFraction: 0,
    isNight: false,
    nightDarkness: 0,
    clockText: '06:00',
    objectiveText: 'Gather wood & stone before dark',
    blueprint: null,
    ghostOk: false,
    toast: '',
    toastTimer: 0,
    wolvesNear: 0,
    nightSpawned: false,
    raining: false,
    rain: [],
    rainTimer: 20,
    particles: [],
    cam: { x: 0, y: 0 },
    timeNow: 0,
    elapsed: 0,
    shotMode,
    speed,
    seed,
    shotReady: false,
    lastTs: 0,
  };
  updateClock(game);
  if (shotMode) stageShot(game, shotMode);
  return game;
}

export function updateClock(game) {
  const daySeconds = CONFIG.dayLengthSeconds;
  const frac = (game.clockSeconds % daySeconds) / daySeconds;
  game.dayFraction = frac;
  const hour = (CONFIG.dayStartHour + frac * 24) % 24;
  const hh = Math.floor(hour);
  const mm = Math.floor((hour - hh) * 60);
  game.clockText = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const wasNight = game.isNight;
  game.isNight = hour >= CONFIG.nightStartHour || hour < CONFIG.dayStartHour;
  // Darkness ramps in over the first hour of night and out at dawn.
  let target = 0;
  if (game.isNight) {
    if (hour >= CONFIG.nightStartHour) target = Math.min(1, (hour - CONFIG.nightStartHour) / 1.5);
    else target = Math.max(0, 1 - (CONFIG.dayStartHour - hour) / 1.5);
  }
  game.nightDarkness = 0.62 * target;
  if (game.isNight && !wasNight && game.phase === 'playing') {
    game.nightSpawned = false;
    game.toast = `Night ${game.day} falls — the ashwolves hunt!`;
    game.toastTimer = 3.5;
    sfx.dusk();
  }
  if (!game.isNight && wasNight && game.phase === 'playing') {
    game.toast = `Dawn of Day ${game.day} — you made it through the night.`;
    game.toastTimer = 3.5;
    sfx.dawn();
  }
}

function showToast(game, text) {
  game.toast = text;
  game.toastTimer = 2.8;
}

function burstParticles(game, x, y, color, n, size) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = 6 + Math.random() * 22;
    game.particles.push({
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d,
      vx: Math.cos(a) * 30,
      vy: Math.sin(a) * 30 - 20,
      life: 0.5 + Math.random() * 0.3,
      maxLife: 0.8,
      size: size || 3,
      color,
    });
  }
}

function updateParticles(game, dt) {
  for (const p of game.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 40 * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

function updateRain(game, dt) {
  game.rainTimer -= dt;
  if (game.rainTimer <= 0) {
    game.raining = !game.raining;
    game.rainTimer = game.raining ? 12 + Math.random() * 10 : 25 + Math.random() * 25;
    if (game.raining) {
      game.rain = [];
      for (let i = 0; i < 70; i++) game.rain.push({ x: Math.random() * CONFIG.viewWidth, y: Math.random() * CONFIG.viewHeight });
    }
  }
  if (game.raining) {
    for (const r of game.rain) {
      r.y += 520 * dt;
      r.x -= 60 * dt;
      if (r.y > CONFIG.viewHeight) { r.y = -20; r.x = Math.random() * (CONFIG.viewWidth + 40); }
    }
  }
}

// One night's wolves appear at dusk, from the treeline.
function spawnNightWolves(game) {
  const count = CONFIG.wolvesPerNightBase + game.day - 1;
  const fresh = spawnWolvesForNight(game.day, count);
  game.wolves.push(...fresh);
  game.nightSpawned = true;
  sfx.growl();
}

function harvestNode(game, node) {
  const p = game.player;
  if (node.kind === 'tree') {
    node.hitsLeft -= 1;
    sfx.chop();
    burstParticles(game, node.x, node.y - 20, '#8a6238', 8, 4);
    if (node.hitsLeft <= 0) {
      node.alive = false;
      node.regrowIn = CONFIG.treeRespawnSeconds;
      p.inventory.wood += CONFIG.treeWoodYield;
      p.stats.gathered += CONFIG.treeWoodYield;
      burstParticles(game, node.x, node.y - 30, '#a9743c', 16, 5);
      showToast(game, `+${CONFIG.treeWoodYield} wood — the pine comes down`);
      sfx.pickup();
    }
  } else if (node.kind === 'rock') {
    node.hitsLeft -= 1;
    sfx.mine();
    burstParticles(game, node.x, node.y - 10, '#9aa0ab', 8, 4);
    if (node.hitsLeft <= 0) {
      node.alive = false;
      node.regrowIn = CONFIG.treeRespawnSeconds;
      p.inventory.stone += CONFIG.rockStoneYield;
      p.stats.gathered += CONFIG.rockStoneYield;
      showToast(game, `+${CONFIG.rockStoneYield} stone — good, solid rock`);
      sfx.pickup();
    }
  } else if (node.kind === 'bush') {
    node.berries = 0;
    node.regrowIn = CONFIG.treeRespawnSeconds;
    p.inventory.berries += CONFIG.bushBerryYield;
    p.stats.gathered += CONFIG.bushBerryYield;
    sfx.pickup();
    burstParticles(game, node.x, node.y - 10, '#d23b4e', 10, 4);
    showToast(game, `+${CONFIG.bushBerryYield} berries — eat with Q when hungry`);
  }
}

function hurtPlayer(game, amount) {
  const p = game.player;
  if (game.timeNow - p.lastHurtAt < CONFIG.hurtCooldownSeconds) return;
  p.lastHurtAt = game.timeNow;
  p.health -= amount;
  p.hurtTimer = 0.35;
  sfx.hurt();
  burstParticles(game, p.x, p.y - 10, '#ff4d5e', 10, 4);
  if (p.health <= 0) {
    p.health = 0;
    endGame(game, false);
  }
}

function endGame(game, won) {
  game.phase = won ? 'won' : 'lost';
  game.blueprint = null;
  if (won) sfx.win();
  else sfx.lose();
}

function updatePlaying(game, dt) {
  const p = game.player;
  const input = game.input;
  game.elapsed += dt;

  // Movement.
  const mv = moveVector(input);
  p.moving = mv.x !== 0 || mv.y !== 0;
  if (p.moving) {
    moveWithCollision(p, mv.x * p.speed * dt, mv.y * p.speed * dt, game.world);
    p.walkPhase += dt * 11;
    p.facing = Math.atan2(mv.y, mv.x);
  }

  // Mouse position in world space.
  input.mouseWorldX = game.cam.x + input.mouseX;
  input.mouseWorldY = game.cam.y + input.mouseY;

  // Clock and the day rolling over.
  const prevDay = game.day;
  game.clockSeconds += dt;
  if (game.clockSeconds >= CONFIG.dayLengthSeconds) {
    game.clockSeconds -= CONFIG.dayLengthSeconds;
    game.day += 1;
    // Dawn of Day 4 means three nights survived: that is the win line.
    if (game.day > CONFIG.nightsToWin) {
      endGame(game, true);
      return;
    }
  }
  updateClock(game);
  if (game.isNight && !game.nightSpawned) spawnNightWolves(game);

  // Hunger and health.
  p.hunger = Math.max(0, p.hunger - CONFIG.hungerDrainPerSecond * dt);
  if (p.hunger <= 0) {
    p.health -= CONFIG.starvingHealthDrainPerSecond * dt;
    if (p.health <= 0) { p.health = 0; endGame(game, false); return; }
  } else if (p.hunger > CONFIG.healthyHungerThreshold && game.timeNow - p.lastHurtAt > 4) {
    p.health = Math.min(CONFIG.playerMaxHealth, p.health + CONFIG.healthyRegenPerSecond * dt);
  }
  // Warmth: a campfire or a shelter heals you through the night.
  const warm = game.world.buildings.find((b) =>
    (b.type === 'campfire' || b.type === 'shelter') &&
    Math.hypot(b.x - p.x, b.y - p.y) < b.radius + 30);
  if (warm) {
    p.health = Math.min(CONFIG.playerMaxHealth, p.health + CONFIG.recipes[warm.type].healPerSecond * dt);
  }
  p.hurtTimer = Math.max(0, p.hurtTimer - dt);
  p.swingTimer = Math.max(0, p.swingTimer - dt);

  // Objective line follows the time of day.
  const hourNow = (CONFIG.dayStartHour + game.dayFraction * 24) % 24;
  if (game.isNight) {
    const hoursToDawn = hourNow >= CONFIG.nightStartHour ? (24 - hourNow) + CONFIG.dayStartHour : CONFIG.dayStartHour - hourNow;
    game.objectiveText = `Survive the night — dawn in ${Math.max(1, Math.ceil(hoursToDawn))}h`;
  } else game.objectiveText = game.day > CONFIG.nightsToWin ? 'Last day — hold on until dawn' : `Night ${game.day} falls at 18:00 — build first`;

  // Keyboard.
  for (const k of consumePressed(input)) {
    if (k === 'p') { game.phase = 'paused'; return; }
    if (k === 'q') {
      const ate = eatFood(p);
      if (ate) { sfx.eat(); showToast(game, ate === 'berries' ? 'Ate berries (+30 hunger)' : 'Ate meat (+22 hunger)'); }
      else { sfx.error(); showToast(game, 'Nothing to eat — gather berries first'); }
    }
    if (k === '1' || k === '2' || k === '3') {
      const type = ['campfire', 'wall', 'shelter'][Number(k) - 1];
      if (game.blueprint === type) game.blueprint = null;
      else if (!canAfford(p.inventory, type)) { sfx.error(); showToast(game, `Not enough for a ${CONFIG.recipes[type].label} yet`); }
      else game.blueprint = type;
    }
    if (k === 'escape') game.blueprint = null;
    if (k === ' ') trySwing(game);
  }

  // Mouse: build placement first, then the axe.
  if (input.clicked) {
    input.clicked = false;
    ensureAudio();
    if (game.blueprint) {
      const b = placeBuilding(game.world, p, game.blueprint, input.mouseWorldX, input.mouseWorldY);
      if (b) {
        sfx.build();
        showToast(game, `${CONFIG.recipes[game.blueprint].label} built!`);
        burstParticles(game, b.x, b.y - 10, '#ffd23e', 14, 4);
        game.blueprint = null;
      } else {
        sfx.error();
        showToast(game, 'Cannot build there — pick clear ground');
      }
    } else if (clickedBuildButton(game)) {
      // Handled inside clickedBuildButton.
    } else if (p.swingTimer <= 0) {
      trySwing(game);
    }
  }
  if (game.blueprint) {
    game.ghostOk = buildableAt(game.world, p, game.blueprint, input.mouseWorldX, input.mouseWorldY);
  }

  // Wolves.
  game.wolvesNear = 0;
  for (const w of game.wolves) {
    if (w.dead) continue;
    const result = updateWolf(w, dt, p, game.world, game.isNight, game.timeNow);
    if (result === 'attack') hurtPlayer(game, w.damage);
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < 420) game.wolvesNear += 1;
    if (w.growlTimer <= 0 && d < 500) { w.growlTimer = 6 + Math.random() * 5; sfx.growl(); }
  }
  // Drop meat from slain wolves, and clear the dead.
  for (const w of game.wolves) {
    if (!w.dead && w.health <= 0) {
      w.dead = true;
      p.stats.wolvesSlain += 1;
      p.inventory.meat += CONFIG.wolfMeatDrop;
      sfx.wolfDie();
      burstParticles(game, w.x, w.y, '#6f7480', 16, 5);
      showToast(game, `Ashwolf slain! +${CONFIG.wolfMeatDrop} meat`);
    }
  }
  game.wolves = game.wolves.filter((w) => !w.dead);
  // Remove wolves that fled far off at dawn.
  game.wolves = game.wolves.filter((w) => Math.hypot(w.x - CONFIG.worldWidth / 2, w.y - CONFIG.worldHeight / 2) < 1400);

  updateWorld(game.world, dt);
  updateParticles(game, dt);
  updateRain(game, dt);
  game.toastTimer = Math.max(0, game.toastTimer - dt);

  // Camera follows the player, clamped to the world.
  game.cam.x = clamp(game.player.x - CONFIG.viewWidth / 2, 0, CONFIG.worldWidth - CONFIG.viewWidth);
  game.cam.y = clamp(game.player.y - CONFIG.viewHeight / 2, 0, CONFIG.worldHeight - CONFIG.viewHeight);
}

function trySwing(game) {
  const p = game.player;
  if (p.swingTimer > 0) return;
  const hit = axeSwing(p, game.world, game.wolves, game.input.mouseWorldX, game.input.mouseWorldY);
  if (hit && hit.type === 'node') harvestNode(game, hit.node);
  else if (hit && hit.type === 'wolf') sfx.hitWolf();
  else sfx.swing();
}

// Clicking a build button (bottom-right HUD) selects that blueprint.
function clickedBuildButton(game) {
  const bw = 196;
  const bh = 46;
  const bx0 = CONFIG.viewWidth - bw - 14;
  const mx = game.input.mouseX;
  const my = game.input.mouseY;
  const types = ['campfire', 'wall', 'shelter'];
  for (let i = 0; i < types.length; i++) {
    const y = CONFIG.viewHeight - 14 - (types.length - i) * (bh + 8);
    if (mx >= bx0 && mx <= bx0 + bw && my >= y && my <= y + bh) {
      const type = types[i];
      if (game.blueprint === type) game.blueprint = null;
      else if (!canAfford(game.player.inventory, type)) { sfx.error(); showToast(game, `Not enough for a ${CONFIG.recipes[type].label} yet`); }
      else game.blueprint = type;
      return true;
    }
  }
  return false;
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

export function updateGame(game, dt) {
  const input = game.input;
  if (game.phase === 'title') {
    consumePressed(input);
    if (input.clicked) {
      input.clicked = false;
      ensureAudio();
      game.phase = 'playing';
      game.clockSeconds = 0;
      game.day = 1;
      updateClock(game);
      showToast(game, 'Gather wood, stone and berries before dark!');
      sfx.dawn();
    }
    // The title screen shows the vale alive behind it.
    game.timeNow += dt;
    updateRain(game, dt);
    updateWorld(game.world, dt);
    game.cam.x = clamp(game.player.x - CONFIG.viewWidth / 2, 0, CONFIG.worldWidth - CONFIG.viewWidth);
    game.cam.y = clamp(game.player.y - CONFIG.viewHeight / 2, 0, CONFIG.worldHeight - CONFIG.viewHeight);
    return;
  }
  if (game.phase === 'paused') {
    for (const k of consumePressed(input)) {
      if (k === 'p') game.phase = 'playing';
    }
    if (input.clicked) input.clicked = false;
    return;
  }
  if (game.phase === 'won' || game.phase === 'lost') {
    game.timeNow += dt;
    for (const k of consumePressed(input)) {
      if (k === 'r') restartGame(game);
    }
    if (input.clicked) input.clicked = false;
    return;
  }
  updatePlaying(game, dt);
}

export function restartGame(game) {
  const seed = game.seed;
  game.world = createWorld(seed);
  game.player = createPlayer(1280, 1060);
  game.wolves = [];
  game.day = 1;
  game.clockSeconds = 0;
  game.blueprint = null;
  game.nightSpawned = false;
  game.toastTimer = 0;
  game.particles = [];
  game.phase = 'playing';
  updateClock(game);
  showToast(game, 'A new dawn in the vale — gather before dark!');
}

export function frame(game, ts) {
  if (!game.lastTs) game.lastTs = ts;
  let dt = Math.min(0.1, (ts - game.lastTs) / 1000);
  game.lastTs = ts;
  game.timeNow += dt;
  if (!game.shotMode) {
    updateGame(game, dt * game.speed);
  } else if (!game.shotReady) {
    // Staged shots render one frozen frame.
    updateGame(game, 0);
  }
  renderGame(game.ctx, game);
  if (game.shotMode && !game.shotReady) {
    game.shotReady = true;
    window.__shotReady = true;
  }
}

// ---------- screenshot staging ----------
// Each shot mode builds one frozen, fully legible scene: the same seeded
// world, the player placed by hand, a campfire already built, wolves in
// frame, and an inventory that shows gathering and building at a glance.

function stageShot(game, mode) {
  const rng = mulberry32(CONFIG.shotSeed);
  game.world = createWorld(CONFIG.shotSeed);
  game.player = createPlayer(1280, 1060);
  game.wolves = [];
  game.phase = 'playing';
  game.raining = false;
  if (mode === 'title') {
    game.phase = 'title';
    game.clockSeconds = (10.5 - CONFIG.dayStartHour) / 24 * CONFIG.dayLengthSeconds; // mid-morning light
    updateClock(game);
    game.cam.x = clamp(1280 - CONFIG.viewWidth / 2, 0, CONFIG.worldWidth - CONFIG.viewWidth);
    game.cam.y = clamp(1060 - CONFIG.viewHeight / 2, 0, CONFIG.worldHeight - CONFIG.viewHeight);
    return;
  }
  const p = game.player;
  if (mode === 'day') {
    // Cover: bright morning, hero moment — chopping a pine beside the fire.
    game.clockSeconds = (10.5 - CONFIG.dayStartHour) / 24 * CONFIG.dayLengthSeconds;
    p.x = 1150; p.y = 980;
    p.facing = -0.5;
    p.swingTimer = 0.2;
    p.health = 82; p.hunger = 64;
    p.inventory = { wood: 12, stone: 8, berries: 5, meat: 2 };
    p.stats = { gathered: 31, built: 2, wolvesSlain: 1, eaten: 2 };
    addBuilding(game.world, 'campfire', 1330, 900);
    addBuilding(game.world, 'wall', 1420, 1010);
    const tree = game.world.trees.find((t) => Math.hypot(t.x - 1090, t.y - 900) < 220) || game.world.trees[0];
    tree.x = 1090; tree.y = 900; tree.hitsLeft = 1;
    const wolf = createWolf(1620, 860, 1);
    wolf.speed = 0;
    game.wolves.push(wolf);
    game.wolvesNear = 1;
    game.toast = '+4 wood — the pine comes down';
    game.toastTimer = 99;
    game.objectiveText = 'Night 1 falls at 18:00 — build first';
  } else if (mode === 'night') {
    // Night: dark, firelight, three wolves closing on the lantern.
    game.clockSeconds = (23.25 - CONFIG.dayStartHour) / 24 * CONFIG.dayLengthSeconds;
    p.x = 1240; p.y = 990;
    p.facing = 0.4;
    p.health = 64; p.hunger = 48;
    p.inventory = { wood: 9, stone: 5, berries: 2, meat: 4 };
    p.stats = { gathered: 44, built: 3, wolvesSlain: 2, eaten: 4 };
    addBuilding(game.world, 'campfire', 1300, 920);
    addBuilding(game.world, 'shelter', 1470, 1080);
    const spots = [[1060, 820], [1560, 820], [1420, 700]];
    for (const [x, y] of spots) {
      const w = createWolf(x, y, 1);
      w.speed = 0;
      game.wolves.push(w);
    }
    game.wolvesNear = 3;
    game.nightSpawned = true;
    game.toast = 'Night 1 falls — the ashwolves hunt!';
    game.toastTimer = 99;
    game.objectiveText = 'Survive the night — dawn is coming';
  } else if (mode === 'gather') {
    // Gathering & building: berry bush and rock at hand, shelter behind.
    game.clockSeconds = (15 - CONFIG.dayStartHour) / 24 * CONFIG.dayLengthSeconds;
    p.x = 1200; p.y = 1000;
    p.facing = -1.2;
    p.swingTimer = 0.18;
    p.health = 94; p.hunger = 81;
    p.inventory = { wood: 18, stone: 11, berries: 9, meat: 1 };
    p.stats = { gathered: 52, built: 3, wolvesSlain: 0, eaten: 1 };
    addBuilding(game.world, 'shelter', 1450, 880);
    addBuilding(game.world, 'campfire', 1330, 1060);
    addBuilding(game.world, 'wall', 1080, 1120);
    const bush = game.world.bushes[0];
    bush.x = 1130; bush.y = 900; bush.berries = 4;
    const rock = game.world.rocks[0];
    rock.x = 1400; rock.y = 940;
    const tree = game.world.trees[1];
    tree.x = 1150; tree.y = 880; tree.hitsLeft = 2;
    const wolf = createWolf(1650, 1080, 1);
    wolf.speed = 0;
    game.wolves.push(wolf);
    game.wolvesNear = 1;
    game.toast = '+4 berries — eat with Q when hungry';
    game.toastTimer = 99;
    game.objectiveText = 'Night 1 falls at 18:00 — build first';
  }
  updateClock(game);
  // updateClock's dusk branch resets nightSpawned when the staged clock
  // crosses into night, so re-assert the staged flags after it runs.
  if (mode === 'night') {
    game.nightSpawned = true;
    game.toast = 'Night 1 falls — the ashwolves hunt!';
    game.toastTimer = 99;
  }
  game.cam.x = clamp(p.x - CONFIG.viewWidth / 2, 0, CONFIG.worldWidth - CONFIG.viewWidth);
  game.cam.y = clamp(p.y - CONFIG.viewHeight / 2, 0, CONFIG.worldHeight - CONFIG.viewHeight);
  game.timeNow = 12;
}
