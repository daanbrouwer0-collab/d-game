// multi-game/bot-arena/renderer.js — High-craft 60fps HTML5 Canvas & Garage Preview Renderer

import { getChassis } from './parts.js';
import { getArena, ARENA_SIZE } from './arenas.js';

const TEAM_COLORS = {
  A: '#6eb5ff', // Slot A (Cyan-Blue)
  B: '#f0b45a', // Slot B (Amber-Gold)
};

/** Shared image cache across Arena & Garage preview canvases. */
const sharedImages = {
  bots: {},
  arenas: {},
  loadingPromise: null,
};

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function preloadAllAssets() {
  if (sharedImages.loadingPromise) return sharedImages.loadingPromise;
  const chassisIds = ['scout', 'tank', 'sniper', 'striker'];
  const arenaIds = ['colosseum', 'lava', 'neon', 'dome'];
  sharedImages.loadingPromise = Promise.all([
    ...chassisIds.map(async (id) => {
      const ch = getChassis(id);
      if (ch && ch.sprite) sharedImages.bots[id] = await loadImage(ch.sprite);
    }),
    ...arenaIds.map(async (id) => {
      const ar = getArena(id);
      if (ar && ar.floor) sharedImages.arenas[id] = await loadImage(ar.floor);
    }),
  ]);
  return sharedImages.loadingPromise;
}

/**
 * Draw mounted weapon overlay in bot-local coordinates (facing UP = -Y).
 */
function drawMountedWeapon(ctx, weaponId, radius, timeSec, firing) {
  ctx.save();
  if (weaponId === 'plasma') {
    // Twin cyan plasma barrels mounted at front sides
    const glow = firing ? '#ffffff' : '#4df0c0';
    ctx.fillStyle = '#2a364e';
    ctx.strokeStyle = glow;
    ctx.lineWidth = 1.6;
    for (const side of [-1, 1]) {
      const x = side * (radius * 0.52);
      ctx.fillRect(x - 3, -radius * 1.15, 6, radius * 0.85);
      ctx.strokeRect(x - 3, -radius * 1.15, 6, radius * 0.85);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, -radius * 1.18, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2a364e';
    }
  } else if (weaponId === 'railgun') {
    // Long twin-rail sniper barrel extending forward
    ctx.fillStyle = '#1f2b42';
    ctx.fillRect(-5, -radius * 1.65, 10, radius * 1.35);
    ctx.strokeStyle = '#6eb5ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-3.5, -radius * 0.35);
    ctx.lineTo(-3.5, -radius * 1.65);
    ctx.moveTo(3.5, -radius * 0.35);
    ctx.lineTo(3.5, -radius * 1.65);
    ctx.stroke();
    // Glowing charging core
    ctx.fillStyle = firing ? '#ffffff' : '#8fd3ff';
    ctx.shadowColor = '#6eb5ff';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, -radius * 1.68, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (weaponId === 'sawblade') {
    // Spinning serrated orange-gold sawblade mounted in front
    ctx.save();
    ctx.translate(0, -radius * 1.15);
    ctx.rotate(timeSec * (firing ? 24 : 10));
    const teeth = 8;
    const outerR = radius * 0.65;
    const innerR = radius * 0.42;
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i * Math.PI) / teeth;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = firing ? '#ffe08a' : '#f0b45a';
    ctx.strokeStyle = '#fff3cc';
    ctx.lineWidth = 1.4;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b3448';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (weaponId === 'rocket') {
    // Dual shoulder rocket pods with red warheads
    for (const side of [-1, 1]) {
      const x = side * (radius * 0.85);
      ctx.fillStyle = '#2d3548';
      ctx.strokeStyle = '#5a6685';
      ctx.lineWidth = 1.5;
      ctx.fillRect(x - 5.5, -radius * 0.65, 11, radius * 1.05);
      ctx.strokeRect(x - 5.5, -radius * 0.65, 11, radius * 1.05);
      ctx.fillStyle = '#ff5a5a';
      ctx.beginPath();
      ctx.arc(x, -radius * 0.68, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Draw module visual aura around bot in local coordinates.
 */
function drawModuleAura(ctx, moduleId, radius, timeSec, accentColor) {
  ctx.save();
  if (moduleId === 'shield') {
    const pulse = 0.75 + Math.sin(timeSec * 6) * 0.25;
    ctx.strokeStyle = `rgba(77, 240, 192, ${0.85 * pulse})`;
    ctx.lineWidth = 3;
    ctx.shadowColor = '#3d9a7a';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 10, 0, Math.PI * 2);
    ctx.stroke();
    const grad = ctx.createRadialGradient(0, 0, radius * 0.7, 0, 0, radius + 10);
    grad.addColorStop(0, 'rgba(61, 154, 122, 0)');
    grad.addColorStop(1, 'rgba(77, 240, 192, 0.28)');
    ctx.fillStyle = grad;
    ctx.fill();
  } else if (moduleId === 'turbo') {
    ctx.fillStyle = '#ff9d3b';
    ctx.shadowColor = '#f0b45a';
    ctx.shadowBlur = 12;
    for (const side of [-7, 7]) {
      ctx.beginPath();
      ctx.moveTo(side - 4, radius * 0.9);
      ctx.lineTo(side + 4, radius * 0.9);
      ctx.lineTo(side, radius + 18 + Math.sin(timeSec * 40 + side) * 6);
      ctx.closePath();
      ctx.fill();
    }
  } else if (moduleId === 'repair') {
    ctx.strokeStyle = '#62f5a8';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = timeSec * 2.5 + (i * Math.PI) / 2;
      const px = Math.cos(a) * (radius + 9);
      const py = Math.sin(a) * (radius + 9);
      ctx.beginPath();
      ctx.moveTo(px - 3, py);
      ctx.lineTo(px + 3, py);
      ctx.moveTo(px, py - 3);
      ctx.lineTo(px, py + 3);
      ctx.stroke();
    }
  } else if (moduleId === 'emp') {
    ctx.strokeStyle = accentColor || '#c084fc';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const a = timeSec * 7 + (i * Math.PI * 2) / 5;
      const r1 = radius + 4;
      const r2 = radius + 16;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a + 0.15) * r2, Math.sin(a + 0.15) * r2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Create an arena renderer instance for 60fps battles & pre-battle previews.
 * @param {HTMLCanvasElement} canvas
 */
export function createArenaRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let dpr = window.devicePixelRatio || 1;
  let scale = 1;

  function resize() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const size = Math.max(240, Math.floor(Math.min(rect.width || 340, rect.height || rect.width || 340)));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    scale = (size / ARENA_SIZE) * dpr;
  }

  function draw(sim) {
    if (!sim) return;
    if (canvas.width < 10 || scale <= 0) resize();
    const nowSec = performance.now() / 1000;

    ctx.save();
    ctx.fillStyle = '#141926';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    let shakeX = 0;
    let shakeY = 0;
    if (sim.screenShake > 0) {
      shakeX = (Math.random() - 0.5) * sim.screenShake * 2.2 * dpr;
      shakeY = (Math.random() - 0.5) * sim.screenShake * 2.2 * dpr;
    }

    ctx.translate(shakeX, shakeY);
    ctx.scale(scale, scale);

    // 1. Arena floor
    const floorImg = sharedImages.arenas[sim.arenaId];
    if (floorImg) {
      ctx.drawImage(floorImg, 0, 0, ARENA_SIZE, ARENA_SIZE);
    } else {
      ctx.fillStyle = '#1f273b';
      ctx.fillRect(0, 0, ARENA_SIZE, ARENA_SIZE);
      ctx.strokeStyle = 'rgba(110, 181, 255, 0.14)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= ARENA_SIZE; i += 50) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, ARENA_SIZE); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(ARENA_SIZE, i); ctx.stroke();
      }
    }

    // 2. Animated hazards & power zones
    for (const h of sim.hazards || []) {
      ctx.save();
      if (h.kind === 'lava') {
        const pulse = 0.85 + Math.sin(nowSec * 4) * 0.15;
        const grad = ctx.createRadialGradient(h.x, h.y, 6, h.x, h.y, h.r);
        grad.addColorStop(0, `rgba(255, 110, 20, ${0.48 * pulse})`);
        grad.addColorStop(0.75, `rgba(200, 35, 0, ${0.32 * pulse})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 140, 40, ${0.55 * pulse})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (h.kind === 'energy') {
        ctx.translate(h.x, h.y);
        ctx.rotate(nowSec * 0.8);
        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, h.r);
        grad.addColorStop(0, 'rgba(77, 240, 192, 0.34)');
        grad.addColorStop(1, 'rgba(61, 154, 122, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, h.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(110, 235, 210, 0.7)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([12, 14]);
        ctx.beginPath();
        ctx.arc(0, 0, h.r - 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // 3. Beveled metallic obstacles
    for (const obs of sim.obstacles || []) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetX = 4;
      ctx.shadowOffsetY = 5;
      if (obs.r !== undefined) {
        const grad = ctx.createRadialGradient(obs.x - obs.r * 0.3, obs.y - obs.r * 0.3, 0, obs.x, obs.y, obs.r);
        grad.addColorStop(0, '#6a7899');
        grad.addColorStop(1, '#262e42');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(200,220,255,0.22)';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        const grad = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.w, obs.y + obs.h);
        grad.addColorStop(0, '#627091');
        grad.addColorStop(1, '#252d40');
        ctx.fillStyle = grad;
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        ctx.strokeStyle = 'rgba(200,220,255,0.22)';
        ctx.lineWidth = 2;
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
      }
      ctx.restore();
    }

    // 4. Bots (only living bots; defeated bot leaves smoke/explosion particles!)
    for (const bot of sim.bots || []) {
      if (bot.hp <= 0) continue;
      const ringColor = TEAM_COLORS[bot.id] || bot.accentColor || '#6eb5ff';

      // Ground team ring + soft underglow
      ctx.save();
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.arc(bot.x, bot.y, bot.radius + 7, 0, Math.PI * 2);
      ctx.stroke();

      const glow = ctx.createRadialGradient(bot.x, bot.y, 4, bot.x, bot.y, bot.radius * 1.7);
      glow.addColorStop(0, `${ringColor}55`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(bot.x, bot.y, bot.radius * 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Rotated chassis + mounted weapon + active module effects
      ctx.save();
      ctx.translate(bot.x, bot.y);
      ctx.rotate(bot.angle + Math.PI / 2);

      // Subtle always-on engine thruster glow
      ctx.fillStyle = `${ringColor}aa`;
      ctx.beginPath();
      ctx.moveTo(-5, bot.radius * 0.85);
      ctx.lineTo(5, bot.radius * 0.85);
      ctx.lineTo(0, bot.radius + 7 + Math.sin(nowSec * 30) * 3);
      ctx.closePath();
      ctx.fill();

      const sprite = sharedImages.bots[bot.chassisId];
      if (sprite) {
        ctx.drawImage(sprite, -bot.radius * 1.55, -bot.radius * 1.55, bot.radius * 3.1, bot.radius * 3.1);
      } else {
        ctx.fillStyle = ringColor;
        ctx.beginPath();
        ctx.arc(0, 0, bot.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Mounted weapon drawn cleanly on top
      const isFiring = bot.cooldowns?.weapon > (bot.weapon?.cooldown || 0.5) * 0.65;
      drawMountedWeapon(ctx, bot.weapon?.id, bot.radius, nowSec, isFiring);

      // Sawblade forward slash arc (fixed — no double rotation!)
      if (bot.weapon?.kind === 'melee' && isFiring) {
        ctx.strokeStyle = '#ffe08a';
        ctx.lineWidth = 4;
        ctx.shadowColor = '#f0b45a';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, -4, bot.radius + 14, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.stroke();
      }

      // Active modules
      if (bot.activeModules?.shield) drawModuleAura(ctx, 'shield', bot.radius, nowSec, ringColor);
      if (bot.activeModules?.turbo) drawModuleAura(ctx, 'turbo', bot.radius, nowSec, ringColor);
      if (bot.activeModules?.repair) drawModuleAura(ctx, 'repair', bot.radius, nowSec, ringColor);
      if (bot.activeModules?.emp) drawModuleAura(ctx, 'emp', bot.radius, nowSec, '#ff6b7a');

      // White hit-flash feedback on impact
      if (bot.hitFlash > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.75, bot.hitFlash * 5)})`;
        ctx.beginPath();
        ctx.arc(0, 0, bot.radius * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Overhead crisp HP bar + slot tag
      const hpPct = Math.max(0, bot.hp / bot.maxHp);
      const barW = 48;
      const barH = 7;
      const bx = bot.x - barW / 2;
      const by = bot.y - bot.radius - 20;
      ctx.fillStyle = 'rgba(10, 14, 24, 0.8)';
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
      ctx.fillStyle = hpPct > 0.5 ? '#3d9a7a' : hpPct > 0.25 ? '#f0b45a' : '#ef5350';
      ctx.fillRect(bx, by, barW * hpPct, barH);
    }

    // 5. Projectiles (rockets & plasma bolts with glowing trails)
    for (const p of sim.projectiles || []) {
      ctx.save();
      ctx.translate(p.x, p.y);
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      if (p.splash > 0) {
        ctx.fillStyle = 'rgba(255, 160, 80, 0.55)';
        ctx.beginPath();
        ctx.arc(-16, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff6a33';
        ctx.beginPath();
        ctx.moveTo(-6, -4.5);
        ctx.lineTo(-24 - Math.random() * 8, 0);
        ctx.lineTo(-6, 4.5);
        ctx.fill();
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(-6, -3.5, 16, 7);
        ctx.fillStyle = '#ff5252';
        ctx.beginPath();
        ctx.moveTo(10, -3.5);
        ctx.lineTo(17, 0);
        ctx.lineTo(10, 3.5);
        ctx.fill();
      } else {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(4, 0);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(3, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Railgun beams
    for (const b of sim.beams || []) {
      ctx.save();
      const alpha = Math.max(0, b.life / 0.35);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 7 * alpha;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5 * alpha;
      ctx.stroke();
      ctx.restore();
    }

    // 7. Muzzle flashes
    for (const f of sim.flashes || []) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life * 6);
      const g = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, f.r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, f.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. Expanding shockwave rings
    for (const sw of sim.shockwaves || []) {
      ctx.save();
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = alpha * 0.9;
      ctx.lineWidth = 4 * alpha + 1;
      ctx.shadowColor = sw.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, Math.max(2, sw.r), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 9. Sparks & explosion particles
    for (const p of sim.particles || []) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 10. Floating damage & status numbers
    for (const ft of sim.floatingTexts || []) {
      ctx.save();
      const yOffset = (1.0 - ft.life) * 34;
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, ft.y - yOffset);
      ctx.fillText(ft.text, ft.x, ft.y - yOffset);
      ctx.restore();
    }

    // 11. Subtle vignette
    const vig = ctx.createRadialGradient(300, 300, 160, 300, 300, 430);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, ARENA_SIZE, ARENA_SIZE);

    ctx.restore();
  }

  resize();
  window.addEventListener('resize', resize);

  return {
    draw,
    preloadAssets: preloadAllAssets,
    resize,
    destroy() {
      window.removeEventListener('resize', resize);
    },
  };
}

/**
 * Create a live animated Robot Turntable Preview renderer for the Garage builder!
 * @param {HTMLCanvasElement} canvas
 */
export function createBotPreviewRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let raf = null;
  let currentBot = null;

  function drawFrame(tMs) {
    if (!canvas.isConnected) {
      raf = null;
      return;
    }
    const t = tMs / 1000;
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;

    ctx.clearRect(0, 0, w, h);

    // Holographic turntable base
    const accent = currentBot?.accentColor || '#6eb5ff';
    const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, w * 0.48);
    bg.addColorStop(0, `${accent}33`);
    bg.addColorStop(0.7, 'rgba(26, 31, 46, 0.85)');
    bg.addColorStop(1, 'rgba(14, 18, 28, 1)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Rotating tactical platform ring
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.45);
    ctx.strokeStyle = `${accent}88`;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    if (currentBot) {
      const radius = w * 0.19;
      ctx.save();
      ctx.translate(cx, cy);
      // Gentle showcase sway so weapon, chassis & module aura are all clearly visible
      ctx.rotate(Math.sin(t * 1.1) * 0.42);

      // Module aura behind/around bot
      drawModuleAura(ctx, currentBot.module, radius, t, accent);

      // Chassis sprite
      const sprite = sharedImages.bots[currentBot.chassis];
      if (sprite) {
        ctx.drawImage(sprite, -radius * 1.65, -radius * 1.65, radius * 3.3, radius * 3.3);
      } else {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Mounted weapon
      drawMountedWeapon(ctx, currentBot.weapon, radius, t, Math.sin(t * 3) > 0.7);
      ctx.restore();
    }

    raf = requestAnimationFrame(drawFrame);
  }

  preloadAllAssets();

  return {
    setBot(bot) {
      currentBot = bot;
      if (!raf) raf = requestAnimationFrame(drawFrame);
    },
    destroy() {
      if (raf) cancelAnimationFrame(raf);
      raf = null;
    },
  };
}
