// EMBERVALE — creatures: the player (a cloaked wanderer with a lantern and an
// axe) and the ashwolves that hunt at night. Movement, axe swings, wolf AI,
// damage and drops all live here.
import { CONFIG } from './config.js';

export function createPlayer(x, y) {
  return {
    x, y,
    radius: CONFIG.playerRadius,
    speed: CONFIG.playerSpeed,
    health: CONFIG.playerMaxHealth,
    hunger: CONFIG.playerMaxHunger,
    facing: 0,
    moving: false,
    walkPhase: 0,
    swingTimer: 0,
    swingAngle: 0,
    hurtTimer: 0,
    lastHurtAt: -99,
    inventory: { wood: 0, stone: 0, berries: 0, meat: 0 },
    stats: { gathered: 0, built: 0, wolvesSlain: 0, eaten: 0 },
  };
}

export function createWolf(x, y, night) {
  return {
    kind: 'wolf',
    x, y,
    radius: 16,
    health: CONFIG.wolfHealth + (night - 1) * 10,
    maxHealth: CONFIG.wolfHealth + (night - 1) * 10,
    speed: CONFIG.wolfNightSpeed,
    damage: CONFIG.wolfDamage,
    attackTimer: 0,
    growlTimer: 2 + Math.random() * 3,
    phase: Math.random() * Math.PI * 2,
    flash: 0,
    dead: false,
  };
}

// Wolves spawn at the world's edge, a little farther out each night.
export function spawnWolvesForNight(night, count) {
  const wolves = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / Math.max(1, count)) * Math.PI * 2 + night * 1.3 + Math.random() * 0.8;
    const cx = CONFIG.worldWidth / 2;
    const cy = CONFIG.worldHeight / 2;
    wolves.push(createWolf(
      cx + Math.cos(angle) * 1050,
      cy + Math.sin(angle) * 800,
      night,
    ));
  }
  return wolves;
}

// A wall or shelter blocks a creature; campfires only slow wolves down.
export function blockedByBuilding(world, x, y, radius) {
  for (const b of world.buildings) {
    if (b.type === 'wall') {
      if (Math.hypot(b.x - x, b.y - y) < b.radius + radius) return b;
    }
    if (b.type === 'shelter') {
      if (Math.hypot(b.x - x, b.y - y) < 52 + radius) return b;
    }
  }
  return null;
}

export function moveWithCollision(entity, dx, dy, world) {
  const nx = entity.x + dx;
  const ny = entity.y + dy;
  const r = entity.radius;
  const clampedX = Math.max(r + 8, Math.min(CONFIG.worldWidth - r - 8, nx));
  const clampedY = Math.max(r + 8, Math.min(CONFIG.worldHeight - r - 8, ny));
  if (!blockedByBuilding(world, clampedX, entity.y, r)) entity.x = clampedX;
  if (!blockedByBuilding(world, entity.x, clampedY, r)) entity.y = clampedY;
}

// The player's axe swing: hits a node (harvest) or a wolf (damage) in range
// toward the aim point. Returns what was hit, or null.
export function axeSwing(player, world, wolves, aimX, aimY) {
  const dx = aimX - player.x;
  const dy = aimY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 4) player.facing = Math.atan2(dy, dx);
  player.swingTimer = CONFIG.axeSwingSeconds;
  player.swingAngle = player.facing;
  let hit = null;
  for (const w of wolves) {
    if (w.dead) continue;
    const d = Math.hypot(w.x - player.x, w.y - player.y);
    const ang = Math.abs(angleDiff(Math.atan2(w.y - player.y, w.x - player.x), player.facing));
    if (d < CONFIG.axeRange + w.radius && ang < 1.1) {
      w.health -= CONFIG.axeDamage;
      w.flash = 0.15;
      hit = { type: 'wolf', wolf: w };
      break;
    }
  }
  if (!hit) {
    const nx = player.x + Math.cos(player.facing) * 46;
    const ny = player.y + Math.sin(player.facing) * 46;
    let best = null;
    let bestD = CONFIG.axeRange;
    const consider = (node) => {
      if (node.kind === 'bush') {
        if (node.berries <= 0) return;
      } else if (!node.alive) return;
      const d = Math.hypot(node.x - nx, node.y - ny);
      if (d < bestD) { bestD = d; best = node; }
    };
    for (const t of world.trees) consider(t);
    for (const r of world.rocks) consider(r);
    for (const b of world.bushes) consider(b);
    if (best) hit = { type: 'node', node: best };
  }
  return hit;
}

export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// One wolf's brain: chase the player, slow down near a campfire's light,
// attack on contact, and melt away at dawn.
export function updateWolf(wolf, dt, player, world, isNight, timeNow) {
  if (wolf.dead) return;
  wolf.attackTimer -= dt;
  wolf.flash = Math.max(0, wolf.flash - dt);
  wolf.growlTimer -= dt;
  const dx = player.x - wolf.x;
  const dy = player.y - wolf.y;
  const dist = Math.hypot(dx, dy);
  if (!isNight && dist > 500) {
    // Dawn: the pack scatters back into the treeline.
    wolf.x += (Math.sign(wolf.x - CONFIG.worldWidth / 2) || 1) * wolf.speed * dt;
    wolf.y += (Math.sign(wolf.y - CONFIG.worldHeight / 2) || 1) * wolf.speed * dt;
    return;
  }
  let speed = isNight ? wolf.speed : wolf.speed * 0.55;
  const fire = world.buildings.find((b) => b.type === 'campfire' && Math.hypot(b.x - player.x, b.y - player.y) < 190);
  if (fire && dist < 260) speed *= 0.45;
  const nx = (dx / (dist || 1)) * speed * dt;
  const ny = (dy / (dist || 1)) * speed * dt;
  const beforeX = wolf.x;
  const beforeY = wolf.y;
  moveWithCollision(wolf, nx, ny, world);
  // A wolf stuck on a wall paces along it instead of pushing through.
  if (Math.hypot(wolf.x - beforeX, wolf.y - beforeY) < speed * dt * 0.3 && dist < 320) {
    moveWithCollision(wolf, -ny * 0.9, nx * 0.9, world);
  }
  wolf.phase += dt * 9;
  if (dist < CONFIG.wolfAttackRange + player.radius && wolf.attackTimer <= 0) {
    wolf.attackTimer = CONFIG.wolfAttackCooldownSeconds;
    return 'attack';
  }
  return null;
}
