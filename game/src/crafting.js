// EMBERVALE — crafting: the three things the player can build, what they cost,
// whether the player can afford one, and where a ghost preview may be placed.
import { CONFIG } from './config.js';
import { addBuilding } from './world.js';

export const BUILD_ORDER = ['campfire', 'wall', 'shelter'];

export function recipeFor(type) {
  return CONFIG.recipes[type];
}

export function canAfford(inventory, type) {
  const r = CONFIG.recipes[type];
  return inventory.wood >= r.wood && inventory.stone >= r.stone;
}

export function affordableList(inventory) {
  return BUILD_ORDER.filter((t) => canAfford(inventory, t));
}

// A spot is buildable when it is inside the world, clear of the pond, clear
// of other buildings and nodes, and not on top of the player.
export function buildableAt(world, player, type, x, y) {
  if (x < 60 || y < 60 || x > CONFIG.worldWidth - 60 || y > CONFIG.worldHeight - 60) return false;
  const pondDx = (x - world.pond.x) / (world.pond.rx + 30);
  const pondDy = (y - world.pond.y) / (world.pond.ry + 30);
  if (pondDx * pondDx + pondDy * pondDy < 1) return false;
  if (Math.hypot(player.x - x, player.y - y) < 70) return false;
  for (const b of world.buildings) {
    if (Math.hypot(b.x - x, b.y - y) < b.radius + CONFIG.recipes[type].radius + 10) return false;
  }
  for (const t of world.trees) {
    if (t.alive && Math.hypot(t.x - x, t.y - y) < 56) return false;
  }
  for (const r of world.rocks) {
    if (r.alive && Math.hypot(r.x - x, r.y - y) < 52) return false;
  }
  return true;
}

// Spend the cost and place the building. Returns the building or null.
export function placeBuilding(world, player, type, x, y) {
  if (!canAfford(player.inventory, type)) return null;
  if (!buildableAt(world, player, type, x, y)) return null;
  const r = CONFIG.recipes[type];
  player.inventory.wood -= r.wood;
  player.inventory.stone -= r.stone;
  player.stats.built += 1;
  return addBuilding(world, type, x, y);
}

// Eat the best food on hand: berries first, then meat. Returns what was eaten.
export function eatFood(player) {
  if (player.inventory.berries > 0) {
    player.inventory.berries -= 1;
    player.hunger = Math.min(CONFIG.playerMaxHunger, player.hunger + CONFIG.berryHunger);
    player.stats.eaten += 1;
    return 'berries';
  }
  if (player.inventory.meat > 0) {
    player.inventory.meat -= 1;
    player.hunger = Math.min(CONFIG.playerMaxHunger, player.hunger + CONFIG.meatHunger);
    player.stats.eaten += 1;
    return 'meat';
  }
  return null;
}
