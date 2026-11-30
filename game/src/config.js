// EMBERVALE — configuration: every tunable number of the survival game lives
// here so balancing never hides inside gameplay code.
export const CONFIG = {
  // Canvas and world.
  viewWidth: 1280,
  viewHeight: 720,
  worldWidth: 2560,
  worldHeight: 1920,
  tile: 64,

  // A full day lasts 120 seconds of play: 78 s of daylight, 42 s of night.
  // The clock starts at 06:00 on Day 1; dawn of Day 4 is the win line.
  dayLengthSeconds: 120,
  dayStartHour: 6,
  nightStartHour: 18,
  nightsToWin: 3,

  // Player.
  playerSpeed: 230,
  playerRadius: 18,
  playerMaxHealth: 100,
  playerMaxHunger: 100,
  hungerDrainPerSecond: 0.55,
  starvingHealthDrainPerSecond: 2.5,
  healthyRegenPerSecond: 1.2,
  healthyHungerThreshold: 60,
  hurtCooldownSeconds: 0.6,
  axeRange: 78,
  axeDamage: 34,
  axeSwingSeconds: 0.34,

  // Harvesting: hits needed, and what each node yields.
  treeHits: 3,
  treeWoodYield: 4,
  rockHits: 3,
  rockStoneYield: 4,
  bushBerryYield: 4,
  treeRespawnSeconds: 45,

  // Food.
  berryHunger: 30,
  meatHunger: 22,

  // Building recipes (wood, stone) and what each building does.
  recipes: {
    campfire: { wood: 5, stone: 3, label: 'Campfire', key: '1', radius: 150, healPerSecond: 2.5 },
    wall: { wood: 4, stone: 0, label: 'Wooden Wall', key: '2', radius: 26 },
    shelter: { wood: 8, stone: 4, label: 'Shelter', key: '3', radius: 110, healPerSecond: 3.5 },
  },

  // Wolves: the night threat.
  wolfHealth: 68,
  wolfSpeed: 132,
  wolfNightSpeed: 168,
  wolfDamage: 9,
  wolfAttackCooldownSeconds: 1.1,
  wolfAttackRange: 34,
  wolfMeatDrop: 2,
  wolvesPerNightBase: 2,

  // World generation counts (seeded, so every run grows the same vale).
  worldSeed: 20261130,
  treeCount: 64,
  rockCount: 30,
  bushCount: 26,
  flowerCount: 90,
  grassCount: 140,

  // Screenshot staging: fixed seeds and clock times per shot mode.
  shotSeed: 777,
};
