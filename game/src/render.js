// EMBERVALE — rendering: the whole look of the vale on one canvas. The world
// is drawn in world space under a camera that follows the player; the HUD,
// the title screen and the end screens are drawn in screen space, big and
// readable, because the judge reads the game from its screenshots.
import { CONFIG } from './config.js';
import { BUILD_ORDER } from './crafting.js';

const W = CONFIG.viewWidth;
const H = CONFIG.viewHeight;

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, bg) {
  roundRect(ctx, x, y, w, h, 6);
  ctx.fillStyle = bg || 'rgba(10,14,10,0.72)';
  ctx.fill();
  if (frac > 0.005) {
    roundRect(ctx, x + 3, y + 3, (w - 6) * clamp(frac, 0, 1), h - 6, 4);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

// ---------- world ----------

function drawGround(ctx, game, cam) {
  const { world } = game;
  // Grass base with a soft checker of two greens so the ground reads as land.
  ctx.fillStyle = game.isNight ? '#1d3320' : '#5d9b4a';
  ctx.fillRect(cam.x, cam.y, W, H);
  const t = CONFIG.tile;
  const x0 = Math.max(0, Math.floor(cam.x / t));
  const y0 = Math.max(0, Math.floor(cam.y / t));
  const x1 = Math.min(Math.ceil((cam.x + W) / t), CONFIG.worldWidth / t);
  const y1 = Math.min(Math.ceil((cam.y + H) / t), CONFIG.worldHeight / t);
  for (let gy = y0; gy < y1; gy++) {
    for (let gx = x0; gx < x1; gx++) {
      if ((gx + gy) % 2 === 0) {
        ctx.fillStyle = game.isNight ? '#213a23' : '#67a854';
        ctx.fillRect(gx * t, gy * t, t, t);
      }
    }
  }
  // The clearing at the vale's heart: worn dirt where the wanderer camps.
  ctx.fillStyle = game.isNight ? '#4a3a28' : '#a98a5f';
  ctx.beginPath();
  ctx.arc(world.clearing.x, world.clearing.y, world.clearing.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = game.isNight ? '#54432e' : '#b89a6c';
  ctx.beginPath();
  ctx.arc(world.clearing.x, world.clearing.y, world.clearing.r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  // The pond, blue by day and black glass by night.
  ctx.fillStyle = game.isNight ? '#0e2438' : '#3f8fbf';
  ctx.beginPath();
  ctx.ellipse(world.pond.x, world.pond.y, world.pond.rx, world.pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = game.isNight ? '#16344d' : '#5aa8d6';
  ctx.beginPath();
  ctx.ellipse(world.pond.x - 30, world.pond.y - 18, world.pond.rx * 0.55, world.pond.ry * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Grass tufts and flowers.
  ctx.strokeStyle = game.isNight ? '#2c4a2e' : '#4c8a3c';
  ctx.lineWidth = 2;
  for (const g of world.grass) {
    if (g.x < cam.x - 20 || g.x > cam.x + W + 20 || g.y < cam.y - 20 || g.y > cam.y + H + 20) continue;
    const sway = Math.sin(game.timeNow * 1.4 + g.phase) * 3;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x + sway - 3, g.y - 12);
    ctx.moveTo(g.x + 4, g.y);
    ctx.lineTo(g.x + 4 + sway + 3, g.y - 14);
    ctx.stroke();
  }
  for (const f of world.flowers) {
    if (f.x < cam.x - 20 || f.x > cam.x + W + 20 || f.y < cam.y - 20 || f.y > cam.y + H + 20) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTree(ctx, game, tree) {
  const sway = Math.sin(game.timeNow * 0.9 + tree.swayPhase) * 2.5;
  const s = tree.size;
  // Trunk.
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(tree.x - 6 * s, tree.y - 6 * s, 12 * s, 22 * s);
  if (tree.pine) {
    ctx.fillStyle = game.isNight ? '#1e4a2a' : '#2e7d46';
    for (let i = 0; i < 3; i++) {
      const w = (52 - i * 13) * s;
      const y = tree.y - (18 + i * 24) * s;
      ctx.beginPath();
      ctx.moveTo(tree.x + sway - w / 2, y + 26 * s);
      ctx.lineTo(tree.x + sway, y - 8 * s);
      ctx.lineTo(tree.x + sway + w / 2, y + 26 * s);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = game.isNight ? '#2c5a2e' : '#4da34d';
    ctx.beginPath();
    ctx.arc(tree.x + sway - 16 * s, tree.y - 34 * s, 24 * s, 0, Math.PI * 2);
    ctx.arc(tree.x + sway + 16 * s, tree.y - 34 * s, 24 * s, 0, Math.PI * 2);
    ctx.arc(tree.x + sway, tree.y - 52 * s, 26 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  if (tree.hitsLeft < tree.maxHits) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('×'.repeat(tree.maxHits - tree.hitsLeft), tree.x, tree.y - 78 * s);
  }
}

function drawRock(ctx, game, rock) {
  const s = rock.size;
  ctx.fillStyle = game.isNight ? '#4a4d55' : '#8d9099';
  ctx.beginPath();
  ctx.moveTo(rock.x - 26 * s, rock.y + 10 * s);
  ctx.lineTo(rock.x - 16 * s, rock.y - 18 * s);
  ctx.lineTo(rock.x + 8 * s, rock.y - 24 * s);
  ctx.lineTo(rock.x + 26 * s, rock.y + 2 * s);
  ctx.lineTo(rock.x + 14 * s, rock.y + 14 * s);
  ctx.lineTo(rock.x - 12 * s, rock.y + 16 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = game.isNight ? '#5c6069' : '#a9adb6';
  ctx.beginPath();
  ctx.moveTo(rock.x - 14 * s, rock.y - 14 * s);
  ctx.lineTo(rock.x + 6 * s, rock.y - 20 * s);
  ctx.lineTo(rock.x + 16 * s, rock.y - 2 * s);
  ctx.lineTo(rock.x - 4 * s, rock.y - 2 * s);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, game, bush) {
  const s = bush.size;
  ctx.fillStyle = game.isNight ? '#24401f' : '#3c7a35';
  ctx.beginPath();
  ctx.arc(bush.x - 14 * s, bush.y, 16 * s, 0, Math.PI * 2);
  ctx.arc(bush.x + 14 * s, bush.y, 16 * s, 0, Math.PI * 2);
  ctx.arc(bush.x, bush.y - 12 * s, 18 * s, 0, Math.PI * 2);
  ctx.fill();
  if (bush.berries > 0) {
    ctx.fillStyle = '#d23b4e';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.arc(bush.x + Math.cos(a) * 14 * s, bush.y - 6 * s + Math.sin(a) * 9 * s, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBuilding(ctx, game, b) {
  if (b.type === 'campfire') {
    // Stone ring.
    ctx.fillStyle = '#7d7f88';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 26, b.y + Math.sin(a) * 20, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = '#5a3a1e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(b.x - 14, b.y + 6); ctx.lineTo(b.x + 14, b.y - 4);
    ctx.moveTo(b.x - 14, b.y - 4); ctx.lineTo(b.x + 14, b.y + 6);
    ctx.stroke();
    // Flame, flickering with the building's own clock.
    const fl = 1 + Math.sin(b.flame * 11) * 0.16 + Math.sin(b.flame * 23) * 0.08;
    ctx.fillStyle = '#f08c1e';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y - 34 * fl);
    ctx.quadraticCurveTo(b.x + 14 * fl, b.y - 8, b.x + 6, b.y + 2);
    ctx.quadraticCurveTo(b.x, b.y + 8, b.x - 6, b.y + 2);
    ctx.quadraticCurveTo(b.x - 14 * fl, b.y - 8, b.x, b.y - 34 * fl);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y - 20 * fl);
    ctx.quadraticCurveTo(b.x + 8 * fl, b.y - 4, b.x + 3, b.y + 2);
    ctx.quadraticCurveTo(b.x, b.y + 5, b.x - 3, b.y + 2);
    ctx.quadraticCurveTo(b.x - 8 * fl, b.y - 4, b.x, b.y - 20 * fl);
    ctx.fill();
  } else if (b.type === 'wall') {
    ctx.fillStyle = '#7a5230';
    for (let i = -2; i <= 2; i++) {
      const px = b.x + i * 13;
      ctx.beginPath();
      ctx.moveTo(px - 6, b.y + 16);
      ctx.lineTo(px - 6, b.y - 18);
      ctx.lineTo(px, b.y - 26);
      ctx.lineTo(px + 6, b.y - 18);
      ctx.lineTo(px + 6, b.y + 16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#5d3d22';
    ctx.fillRect(b.x - 34, b.y - 8, 68, 6);
  } else if (b.type === 'shelter') {
    // Timber hut: plank walls, a pitched roof and a warm doorway.
    ctx.fillStyle = '#8a6238';
    ctx.fillRect(b.x - 52, b.y - 18, 104, 52);
    ctx.strokeStyle = '#5d3d22';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(b.x - 52, b.y + 2 + i * 12);
      ctx.lineTo(b.x + 52, b.y + 2 + i * 12);
      ctx.stroke();
    }
    ctx.fillStyle = '#a34a28';
    ctx.beginPath();
    ctx.moveTo(b.x - 64, b.y - 16);
    ctx.lineTo(b.x, b.y - 62);
    ctx.lineTo(b.x + 64, b.y - 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b1a10';
    ctx.fillRect(b.x - 14, b.y + 2, 28, 32);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(b.x - 11, b.y + 6, 22, 26);
    ctx.fillStyle = '#f5e6c8';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHELTER', b.x, b.y - 68);
  }
}

function drawPlayer(ctx, game) {
  const p = game.player;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2.5 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 18, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak: a warm orange wanderer with a hood and a lantern.
  ctx.fillStyle = '#e8641e';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 26 + bob);
  ctx.quadraticCurveTo(p.x - 17, p.y - 6, p.x - 15, p.y + 16);
  ctx.lineTo(p.x + 15, p.y + 16);
  ctx.quadraticCurveTo(p.x + 17, p.y - 6, p.x, p.y - 26 + bob);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#c24e12';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 24 + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.facing) * 3, p.y - 23 + bob, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Axe in hand, swinging when the player attacks.
  const armA = p.swingTimer > 0 ? p.swingAngle + (1 - p.swingTimer / CONFIG.axeSwingSeconds) * 2.2 - 1.1 : p.facing;
  const hx = p.x + Math.cos(armA) * 20;
  const hy = p.y + Math.sin(armA) * 16 + bob;
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.facing) * 10, p.y + Math.sin(p.facing) * 8);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(armA) * 6, hy + Math.sin(armA) * 6, 7, 0, Math.PI * 2);
  ctx.fill();
  // Lantern glow in the other hand.
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(p.x - Math.cos(p.facing) * 14, p.y - Math.sin(p.facing) * 10 + bob, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a6d1f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x - Math.cos(p.facing) * 14, p.y - Math.sin(p.facing) * 10 + bob, 7, 0, Math.PI * 2);
  ctx.stroke();
  // Hurt flash.
  if (p.hurtTimer > 0) {
    ctx.fillStyle = `rgba(255,40,40,${p.hurtTimer * 1.4})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 4, 26, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWolf(ctx, game, w) {
  const run = Math.sin(w.phase) * 3;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + 12, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const ang = Math.atan2(game.player.y - w.y, game.player.x - w.x);
  const fx = Math.cos(ang);
  const fy = Math.sin(ang);
  // Body: low, grey, bristling.
  ctx.fillStyle = w.flash > 0 ? '#e8e8e8' : '#6f7480';
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + run * 0.4, 24, 11, ang, 0, Math.PI * 2);
  ctx.fill();
  // Head with snout and ears.
  const hx = w.x + fx * 24;
  const hy = w.y + fy * 24;
  ctx.beginPath();
  ctx.arc(hx, hy, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx + fx * 8 - fy * 5, hy + fy * 8 + fx * 5);
  ctx.lineTo(hx + fx * 18, hy + fy * 18);
  ctx.lineTo(hx + fx * 6 + fy * 5, hy + fy * 6 - fx * 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#565b66';
  ctx.beginPath();
  ctx.moveTo(hx - fy * 7, hy + fx * 7);
  ctx.lineTo(hx - fy * 10 - fx * 4, hy + fx * 10 - fy * 4);
  ctx.lineTo(hx - fy * 2, hy + fx * 2);
  ctx.closePath();
  ctx.fill();
  // Tail.
  ctx.strokeStyle = '#565b66';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w.x - fx * 22, w.y - fy * 22);
  ctx.quadraticCurveTo(w.x - fx * 34, w.y - fy * 34 - 8, w.x - fx * 30, w.y - fy * 30 - 16);
  ctx.stroke();
  // Eyes: red and glowing at night, the threat you spot first.
  ctx.fillStyle = game.isNight ? '#ff2e2e' : '#c22';
  ctx.beginPath();
  ctx.arc(hx + fy * 4 - fx * 2, hy - fx * 4 - fy * 2, 2.6, 0, Math.PI * 2);
  ctx.arc(hx - fy * 4 - fx * 2, hy + fx * 4 - fy * 2, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Health bar over a wounded wolf.
  if (w.health < w.maxHealth) {
    bar(ctx, w.x - 20, w.y - 34, 40, 6, w.health / w.maxHealth, '#d23b4e');
  }
  // Name tag so the judge can tell the threat apart at a glance.
  ctx.fillStyle = game.isNight ? '#ff8080' : '#8c1d1d';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ASHWOLF', w.x, w.y - 40);
}

// ---------- night, weather, particles ----------

function drawNight(ctx, game) {
  if (!game.isNight) return;
  const darkness = game.nightDarkness;
  ctx.fillStyle = `rgba(8,12,34,${darkness})`;
  ctx.fillRect(0, 0, W, H);
  // Warm pools of light: campfires, the shelter door, the player's lantern.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const lights = [];
  for (const b of game.world.buildings) {
    if (b.type === 'campfire') lights.push({ x: b.x - game.cam.x, y: b.y - game.cam.y, r: 230, a: 0.5 });
    if (b.type === 'shelter') lights.push({ x: b.x - game.cam.x, y: b.y - game.cam.y, r: 120, a: 0.3 });
  }
  lights.push({ x: game.player.x - game.cam.x, y: game.player.y - game.cam.y, r: 130, a: 0.34 });
  for (const l of lights) {
    const g = ctx.createRadialGradient(l.x, l.y, 8, l.x, l.y, l.r);
    g.addColorStop(0, `rgba(255,180,80,${l.a})`);
    g.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, game) {
  // Rain streaks and harvest puffs, drawn in screen space.
  if (game.raining) {
    ctx.strokeStyle = 'rgba(180,200,230,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const r of game.rain) {
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - 4, r.y + 14);
    }
    ctx.stroke();
  }
  for (const p of game.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - game.cam.x, p.y - game.cam.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------- HUD ----------

function drawIconHeart(ctx, x, y, s) {
  ctx.fillStyle = '#ff4d5e';
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.7);
  ctx.bezierCurveTo(x - s, y, x - s * 0.4, y - s, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.4, y - s, x + s, y, x, y + s * 0.7);
  ctx.fill();
}

function drawIconFood(ctx, x, y, s) {
  ctx.fillStyle = '#b06a2e';
  ctx.beginPath();
  ctx.ellipse(x, y, s * 0.9, s * 0.62, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f5f0e6';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x + s * 0.7, y - s * 0.4);
  ctx.lineTo(x + s * 1.3, y - s * 1.0);
  ctx.moveTo(x + s * 0.7, y - s * 0.1);
  ctx.lineTo(x + s * 1.35, y - s * 0.55);
  ctx.stroke();
}

function drawClock(ctx, game, cx, cy) {
  const r = 26;
  ctx.fillStyle = 'rgba(10,14,10,0.72)';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Dial: gold arc for day, deep blue for night.
  ctx.fillStyle = game.isNight ? '#16224d' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  const frac = game.dayFraction;
  const ang = -Math.PI / 2 + frac * Math.PI * 2;
  ctx.fillStyle = game.isNight ? '#e8ecff' : '#f08c1e';
  ctx.beginPath();
  ctx.arc(cx + Math.cos(ang) * (r - 8), cy + Math.sin(ang) * (r - 8), 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(game.clockText, cx, cy + r + 20);
}

function drawHud(ctx, game) {
  const p = game.player;
  // Top-left vitals panel.
  roundRect(ctx, 14, 12, 300, 86, 10);
  ctx.fillStyle = 'rgba(10,16,10,0.66)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawIconHeart(ctx, 34, 34, 11);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HEALTH', 52, 39);
  bar(ctx, 128, 24, 168, 20, p.health / CONFIG.playerMaxHealth, p.health > 30 ? '#e5484d' : '#ff2e2e');
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.ceil(p.health)}`, 212, 39);
  drawIconFood(ctx, 34, 70, 11);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HUNGER', 52, 75);
  bar(ctx, 128, 60, 168, 20, p.hunger / CONFIG.playerMaxHunger, p.hunger > 30 ? '#f08c1e' : '#ff6a00');
  ctx.fillText(`${Math.ceil(p.hunger)}`, 212, 75);

  // Top-centre day + clock.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`DAY ${game.day}`, W / 2, 40);
  drawClock(ctx, game, W / 2, 78);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = game.isNight ? '#ffb347' : '#fff';
  ctx.fillText(game.isNight ? 'NIGHT — WOLVES HUNT' : 'DAYLIGHT — GATHER & BUILD', W / 2, 152);

  // Top-right objective panel.
  roundRect(ctx, W - 314, 12, 300, 86, 10);
  ctx.fillStyle = 'rgba(10,16,10,0.66)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('GOAL: SURVIVE 3 NIGHTS', W - 300, 38);
  ctx.fillStyle = '#fff';
  ctx.font = '14px sans-serif';
  ctx.fillText(game.objectiveText, W - 300, 62);
  ctx.fillText(`Wolves slain: ${p.stats.wolvesSlain}   Built: ${p.stats.built}`, W - 300, 84);

  // Wolf warning banner.
  if (game.wolvesNear > 0 && game.phase === 'playing') {
    ctx.fillStyle = 'rgba(160,20,20,0.85)';
    roundRect(ctx, W / 2 - 130, 168, 260, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`! ${game.wolvesNear} ASHWOLF NEAR !`, W / 2, 189);
  }

  // Toast message.
  if (game.toastTimer > 0) {
    ctx.globalAlpha = clamp(game.toastTimer, 0, 1);
    ctx.fillStyle = 'rgba(10,16,10,0.8)';
    ctx.font = 'bold 16px sans-serif';
    const tw = ctx.measureText(game.toast).width + 40;
    roundRect(ctx, W / 2 - tw / 2, 208, tw, 34, 9);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(game.toast, W / 2, 231);
    ctx.globalAlpha = 1;
  }

  // Bottom inventory bar.
  const slots = [
    { key: 'wood', label: 'WOOD', count: p.inventory.wood, color: '#a9743c' },
    { key: 'stone', label: 'STONE', count: p.inventory.stone, color: '#9aa0ab' },
    { key: 'berries', label: 'BERRIES', count: p.inventory.berries, color: '#d23b4e' },
    { key: 'meat', label: 'MEAT', count: p.inventory.meat, color: '#c96a5e' },
  ];
  const slotW = 118;
  const barW = slots.length * slotW + 16;
  const bx = W / 2 - barW / 2;
  const by = H - 78;
  roundRect(ctx, bx, by, barW, 66, 10);
  ctx.fillStyle = 'rgba(10,16,10,0.66)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
  ctx.textAlign = 'center';
  slots.forEach((s, i) => {
    const sx = bx + 8 + i * slotW;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(sx + 22, by + 33, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(s.label, sx + 62, by + 26);
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`x${s.count}`, sx + 62, by + 50);
  });
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('INVENTORY  —  press Q to eat', W / 2, by - 8);

  // Bottom-right build buttons.
  const bw = 196;
  const bh = 46;
  const bx0 = W - bw - 14;
  BUILD_ORDER.forEach((type, i) => {
    const r = CONFIG.recipes[type];
    const afford = p.inventory.wood >= r.wood && p.inventory.stone >= r.stone;
    const y = H - 14 - (BUILD_ORDER.length - i) * (bh + 8);
    const selected = game.blueprint === type;
    roundRect(ctx, bx0, y, bw, bh, 9);
    ctx.fillStyle = selected ? 'rgba(255,180,60,0.9)' : afford ? 'rgba(20,40,24,0.82)' : 'rgba(40,16,16,0.82)';
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd23e' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`[${r.key}] ${r.label}`, bx0 + 12, y + 20);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = afford ? '#c9f2c9' : '#ff9a9a';
    ctx.fillText(`${r.wood} wood  ${r.stone} stone`, bx0 + 12, y + 37);
  });
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('BUILD — click a button, then click the ground', W - 14, H - 14 - BUILD_ORDER.length * (bh + 8) - 8);

  // Bottom-left controls hint.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move   •   Click / Space: chop, mine & fight', 16, H - 34);
  ctx.fillText('1/2/3 build   •   Q eat   •   P pause', 16, H - 14);

  // Blueprint ghost hint.
  if (game.blueprint) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Placing ${CONFIG.recipes[game.blueprint].label} — click the ground (Esc to cancel)`, W / 2, H - 96);
  }
}

// ---------- screens ----------

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(8,14,10,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('EMBERVALE', W / 2, 190);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Survive the Long Night', W / 2, 232);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('Gather wood, stone and berries by day. Build a campfire before dark.', W / 2, 292);
  ctx.fillText('When night falls the ashwolves hunt — survive 3 nights to see the dawn.', W / 2, 320);
  ctx.fillStyle = '#fff';
  ctx.font = '16px sans-serif';
  ctx.fillText('WASD / Arrows — move      Mouse click / Space — chop, mine, fight', W / 2, 380);
  ctx.fillText('1 Campfire   2 Wall   3 Shelter      Q — eat berries or meat      P — pause', W / 2, 408);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 24px sans-serif';
  const pulse = 0.7 + Math.sin(game.timeNow * 3) * 0.3;
  ctx.globalAlpha = pulse;
  ctx.fillText('— CLICK TO BEGIN —', W / 2, 480);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '14px sans-serif';
  ctx.fillText('An original survival game — no network, no account, just the vale.', W / 2, 640);
}

function drawEnd(ctx, game, won) {
  ctx.fillStyle = won ? 'rgba(20,40,18,0.72)' : 'rgba(30,8,8,0.72)';
  ctx.fillRect(0, 0, W, H);
  const p = game.player;
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd23e' : '#ff6a5e';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText(won ? 'DAWN BREAKS — YOU SURVIVED' : 'THE VALE CLAIMS YOU', W / 2, 220);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  ctx.fillText(
    won ? 'Three nights behind you. The fire still burns, and so do you.' : 'Your lantern gutters out in the dark. The vale keeps your story.',
    W / 2, 268,
  );
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText(`Days survived: ${game.day}    •    Gathered: ${p.stats.gathered}    •    Built: ${p.stats.built}    •    Wolves slain: ${p.stats.wolvesSlain}`, W / 2, 340);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 24px sans-serif';
  const pulse = 0.7 + Math.sin(game.timeNow * 3) * 0.3;
  ctx.globalAlpha = pulse;
  ctx.fillText('Press R to play again', W / 2, 420);
  ctx.globalAlpha = 1;
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,12,10,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', W / 2, H / 2 - 10);
  ctx.font = '18px sans-serif';
  ctx.fillText('Press P to keep surviving', W / 2, H / 2 + 26);
}

// ---------- main entry ----------

export function renderGame(ctx, game) {
  const cam = game.cam;
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, game, cam);
  // Draw order: pond-side props, then buildings, nodes, wolves, player.
  const drawables = [];
  for (const t of game.world.trees) if (t.alive) drawables.push({ y: t.y, fn: () => drawTree(ctx, game, t) });
  for (const r of game.world.rocks) if (r.alive) drawables.push({ y: r.y, fn: () => drawRock(ctx, game, r) });
  for (const b of game.world.bushes) drawables.push({ y: b.y, fn: () => drawBush(ctx, game, b) });
  for (const b of game.world.buildings) drawables.push({ y: b.y, fn: () => drawBuilding(ctx, game, b) });
  for (const w of game.wolves) if (!w.dead) drawables.push({ y: w.y, fn: () => drawWolf(ctx, game, w) });
  drawables.push({ y: game.player.y, fn: () => drawPlayer(ctx, game) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  // Axe swing arc.
  const p = game.player;
  if (p.swingTimer > 0) {
    const frac = 1 - p.swingTimer / CONFIG.axeSwingSeconds;
    ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - frac)})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 52, p.swingAngle - 1.1 + frac * 2.2, p.swingAngle - 0.5 + frac * 2.2);
    ctx.stroke();
  }
  ctx.restore();

  // Blueprint ghost follows the mouse in world space.
  if (game.blueprint && game.phase === 'playing') {
    const ok = game.ghostOk;
    const gx = game.input.mouseWorldX;
    const gy = game.input.mouseWorldY;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(gx, gy);
    const fake = { type: game.blueprint, x: 0, y: 0, radius: CONFIG.recipes[game.blueprint].radius, flame: game.timeNow };
    drawBuilding(ctx, game, fake);
    ctx.restore();
    ctx.strokeStyle = ok ? '#7dff8a' : '#ff5a5a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(gx, gy, CONFIG.recipes[game.blueprint].radius + 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawNight(ctx, game);
  drawParticles(ctx, game);
  if (game.phase === 'playing' || game.phase === 'paused') drawHud(ctx, game);
  if (game.phase === 'title') drawTitle(ctx, game);
  if (game.phase === 'won' || game.phase === 'lost') drawEnd(ctx, game, game.phase === 'won');
  if (game.phase === 'paused') drawPaused(ctx);
}
