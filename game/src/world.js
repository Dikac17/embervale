// EMBERVALE — the world: a seeded vale of grass, pines, rocks, berry bushes,
// a pond, and the things the player builds in it. Nodes carry hit points so
// chopping and mining feel like work, and regrow after a while.
import { CONFIG } from './config.js';
import { mulberry32, intRandom, pickRandom, rangeRandom } from './random.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    trees: [],
    rocks: [],
    bushes: [],
    flowers: [],
    grass: [],
    buildings: [],
    pond: { x: 2050, y: 420, rx: 220, ry: 130 },
    clearing: { x: 1280, y: 960, r: 210 },
  };

  const farFromClearing = (x, y, margin) => {
    const dx = x - world.clearing.x;
    const dy = y - world.clearing.y;
    return Math.hypot(dx, dy) > world.clearing.r + margin;
  };
  const farFromPond = (x, y, margin) => {
    const dx = (x - world.pond.x) / (world.pond.rx + margin);
    const dy = (y - world.pond.y) / (world.pond.ry + margin);
    return dx * dx + dy * dy > 1;
  };
  const scatter = (count, margin) => {
    const spots = [];
    let guard = 0;
    while (spots.length < count && guard < count * 40) {
      guard++;
      const x = rangeRandom(rng, 90, CONFIG.worldWidth - 90);
      const y = rangeRandom(rng, 90, CONFIG.worldHeight - 90);
      if (!farFromClearing(x, y, margin) || !farFromPond(x, y, 20)) continue;
      if (spots.some((s) => Math.hypot(s.x - x, s.y - y) < 74)) continue;
      spots.push({ x, y });
    }
    return spots;
  };

  for (const s of scatter(CONFIG.treeCount, 40)) {
    world.trees.push({
      kind: 'tree', x: s.x, y: s.y,
      pine: rng() < 0.6,
      size: rangeRandom(rng, 0.85, 1.25),
      hitsLeft: CONFIG.treeHits,
      maxHits: CONFIG.treeHits,
      swayPhase: rangeRandom(rng, 0, Math.PI * 2),
      regrowIn: 0,
      alive: true,
    });
  }
  for (const s of scatter(CONFIG.rockCount, 30)) {
    world.rocks.push({
      kind: 'rock', x: s.x, y: s.y,
      size: rangeRandom(rng, 0.8, 1.3),
      hitsLeft: CONFIG.rockHits,
      maxHits: CONFIG.rockHits,
      regrowIn: 0,
      alive: true,
    });
  }
  for (const s of scatter(CONFIG.bushCount, 30)) {
    world.bushes.push({
      kind: 'bush', x: s.x, y: s.y,
      size: rangeRandom(rng, 0.9, 1.2),
      berries: CONFIG.bushBerryYield,
      regrowIn: 0,
    });
  }
  for (const s of scatter(CONFIG.flowerCount, 0)) {
    world.flowers.push({ x: s.x, y: s.y, color: pickRandom(rng, ['#e8a0b4', '#f2d06b', '#c9a7f5', '#f5f0e6']) });
  }
  for (const s of scatter(CONFIG.grassCount, 0)) {
    world.grass.push({ x: s.x, y: s.y, phase: rangeRandom(rng, 0, Math.PI * 2) });
  }
  return world;
}

// A building the player placed: campfire, wall or shelter.
export function addBuilding(world, type, x, y) {
  const recipe = CONFIG.recipes[type];
  const building = {
    type, x, y,
    radius: recipe.radius,
    bornAt: 0,
    flame: 0,
  };
  world.buildings.push(building);
  return building;
}

export function buildingAt(world, x, y, pad) {
  return world.buildings.find((b) => Math.hypot(b.x - x, b.y - y) < b.radius + (pad || 0));
}

// Nearest harvestable node of any kind within reach of a point.
export function nearestNode(world, x, y, reach) {
  let best = null;
  let bestD = reach;
  const consider = (node) => {
    if (!node.alive && node.kind !== 'bush') return;
    if (node.kind === 'bush' && node.berries <= 0) return;
    const d = Math.hypot(node.x - x, node.y - y);
    if (d < bestD) { bestD = d; best = node; }
  };
  for (const t of world.trees) consider(t);
  for (const r of world.rocks) consider(r);
  for (const b of world.bushes) consider(b);
  return best;
}

// Regrow chopped trees, mined rocks and picked bushes over time.
export function updateWorld(world, dt) {
  for (const t of world.trees) {
    if (!t.alive) {
      t.regrowIn -= dt;
      if (t.regrowIn <= 0) { t.alive = true; t.hitsLeft = t.maxHits; }
    }
  }
  for (const r of world.rocks) {
    if (!r.alive) {
      r.regrowIn -= dt;
      if (r.regrowIn <= 0) { r.alive = true; r.hitsLeft = r.maxHits; }
    }
  }
  for (const b of world.bushes) {
    if (b.berries < CONFIG.bushBerryYield) {
      b.regrowIn -= dt;
      if (b.regrowIn <= 0) b.berries = CONFIG.bushBerryYield;
    }
  }
  for (const b of world.buildings) b.flame += dt;
}

export function countAlive(world) {
  return {
    trees: world.trees.filter((t) => t.alive).length,
    rocks: world.rocks.filter((r) => r.alive).length,
    bushes: world.bushes.filter((b) => b.berries > 0).length,
  };
}
