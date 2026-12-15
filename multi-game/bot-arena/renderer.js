// multi-game/bot-arena/renderer.js — High-craft 60fps HTML5 Canvas & Garage Preview Renderer

import { getChassis } from './parts.js';
import { ARENA_SIZE, getArena } from './arenas.js';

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
  
  // We need to load all 6 arena IDs and 4 chassis. Let's look at parts.js and arenas.js exports.
  const chassisIds = ['scout', 'tank', 'sniper', 'striker'];
  const arenaIds = ['colosseum', 'lava', 'neon', 'dome', 'ice', 'swamp']; // Added ice and swamp
  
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
 * Draw a translucent vision cone wedge ahead of each live bot.
 * Tinted warm amber/red when enemy is visible, cool cyan/teal when searching.
 */
export function drawVisionCone(ctx, bot, showSensors = false) {
  if (!bot || bot.hp <= 0) return;
  const range = bot.visionRange || 225;
  const halfAngle = bot.visionHalfAngle || 1.05;
  const alpha = showSensors ? 0.18 : 0.09;

  let fillColor, strokeColor;
  if (bot.enemyVisible) {
    fillColor = `rgba(240, 140, 60, ${alpha})`;
    strokeColor = `rgba(255, 100, 50, ${showSensors ? 0.7 : 0.3})`;
  } else {
    fillColor = `rgba(61, 200, 190, ${alpha})`;
    strokeColor = `rgba(80, 220, 210, ${showSensors ? 0.7 : 0.3})`;
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(bot.x, bot.y);
  ctx.arc(bot.x, bot.y, range, bot.angle - halfAngle, bot.angle + halfAngle);
  ctx.closePath();
  ctx.fillStyle = fillColor;
  ctx.fill();

  if (showSensors) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(bot.x, bot.y, range, bot.angle - halfAngle, bot.angle + halfAngle);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/**
 * Draw a pulsing '?' tactical marker at the last known enemy position
 * when the bot has lost sight of its opponent.
 */
function drawLostEnemyMarker(ctx, bot, timeSec) {
  if (bot.enemyVisible || !bot.lastKnownEnemy) return;
  const lx = bot.lastKnownEnemy.x;
  const ly = bot.lastKnownEnemy.y;
  const pulse = 0.6 + 0.4 * Math.sin(timeSec * 5);

  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#f0b45a';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', lx, ly);

  // Pulsing ring around the marker
  ctx.strokeStyle = `rgba(240, 180, 90, ${pulse * 0.6})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(lx, ly, 12 + pulse * 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw active utility module aura around bot (shield, turbo, repair, emp, mine).
 */
function drawModuleAura(ctx, moduleId, radius, timeSec, accent = '#6eb5ff') {
  if (!moduleId) return;
  ctx.save();
  if (moduleId === 'shield') {
    const pulse = 0.7 + Math.sin(timeSec * 8) * 0.25;
    ctx.strokeStyle = `rgba(110, 181, 255, ${pulse})`;
    ctx.fillStyle = 'rgba(110, 181, 255, 0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (moduleId === 'turbo') {
    ctx.strokeStyle = 'rgba(240, 180, 90, 0.85)';
    ctx.lineWidth = 2.5;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 7, radius + 4);
      ctx.lineTo(i * 9, radius + 15 + Math.sin(timeSec * 25 + i) * 4);
      ctx.stroke();
    }
  } else if (moduleId === 'repair') {
    const pulse = 0.55 + Math.sin(timeSec * 6) * 0.3;
    ctx.strokeStyle = `rgba(61, 154, 122, ${pulse})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 9, 0, Math.PI * 2);
    ctx.stroke();
  } else if (moduleId === 'emp') {
    ctx.strokeStyle = 'rgba(179, 136, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, radius + 10, timeSec * 4, timeSec * 4 + Math.PI * 1.5);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (moduleId === 'mine') {
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(0, radius + 7, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draw mounted weapon overlay in bot-local coordinates (facing UP = -Y).
 */
function drawMountedWeapon(ctx, weaponId, radius, timeSec, firing) {
  ctx.save();
  
  // --- NEW WEAPONS: FLAMETHROWER & EMP CANNON ---
  if (weaponId === 'flamethrower') {
    // Orange nozzle
    ctx.fillStyle = '#2a364e';
    ctx.fillRect(-4, -radius * 1.2, 8, radius * 0.9);
    ctx.strokeStyle = '#ff7b29';
    ctx.lineWidth = 2;
    ctx.strokeRect(-4, -radius * 1.2, 8, radius * 0.9);
    
    // Fire cone burst if firing
    if (firing) {
      const grad = ctx.createRadialGradient(0, -radius * 1.3, 0, 0, -radius * 1.3, radius * 2);
      grad.addColorStop(0, 'rgba(255, 123, 41, 0.8)');
      grad.addColorStop(0.5, 'rgba(255, 69, 0, 0.4)');
      grad.addColorStop(1, 'rgba(255, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-radius * 1.5, -radius * 1.3);
      ctx.lineTo(radius * 1.5, -radius * 1.3);
      ctx.lineTo(0, -radius * 3.5);
      ctx.closePath();
      ctx.fill();
    }
  } else if (weaponId === 'emp_cannon') {
    // Violet electric coils
    ctx.strokeStyle = '#b388ff';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#b388ff';
    ctx.shadowBlur = firing ? 15 : 5;
    for (let i = 0; i < 4; i++) {
      const y = -radius * 0.5 - i * (radius * 0.4);
      ctx.beginPath();
      ctx.arc(0, y, radius * 0.6, 0, Math.PI, true);
      ctx.stroke();
    }
    // Central spark when firing
    if (firing) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -radius * 1.5, radius * 0.4 + Math.random() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } 
  // --- EXISTING WEAPONS (Keeping original logic) ---
  else if (weaponId === 'plasma') {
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
    ctx.fillStyle = firing ? '#ffffff' : '#8fd3ff';
    ctx.shadowColor = '#6eb5ff';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, -radius * 1.68, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (weaponId === 'sawblade') {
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
 * Draw drivetrain indicators underneath/around bots.
 */
function drawDrivetrain(ctx, drivetrainId, radius, timeSec) {
  ctx.save();
  if (drivetrainId === 'treads') {
    // Tread tracks
    ctx.fillStyle = '#1a2233';
    ctx.fillRect(-radius * 1.1, -radius * 0.8, radius * 0.4, radius * 1.6);
    ctx.fillRect(radius * 0.7, -radius * 0.8, radius * 0.4, radius * 1.6);
    // Tread lines moving
    ctx.strokeStyle = '#3d4660';
    ctx.lineWidth = 2;
    const offset = (timeSec * 50) % 10;
    for(let i=-radius; i<radius*1.5; i+=10) {
       ctx.beginPath(); ctx.moveTo(-radius*1.1, i+offset); ctx.lineTo(-radius*0.7, i+offset); ctx.stroke();
       ctx.beginPath(); ctx.moveTo(radius*0.7, i+offset); ctx.lineTo(radius*1.1, i+offset); ctx.stroke();
    }
  } else if (drivetrainId === 'hover') {
    // Glowing cyan hover ring
    const pulse = 0.5 + Math.sin(timeSec * 8) * 0.3;
    ctx.strokeStyle = `rgba(110, 235, 210, ${pulse})`;
    ctx.lineWidth = 4;
    ctx.shadowColor = '#6eebd2';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.5, radius * 1.2, radius * 0.6, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (drivetrainId === 'jumpjets') {
    // Twin jump-jet pods
    ctx.fillStyle = '#4a5573';
    ctx.beginPath();
    ctx.arc(-radius * 0.8, radius * 0.6, radius * 0.3, 0, Math.PI * 2);
    ctx.arc(radius * 0.8, radius * 0.6, radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
    // Thrust flame
    if (Math.sin(timeSec * 15) > 0) {
       ctx.fillStyle = 'rgba(110, 181, 255, 0.6)';
       ctx.beginPath();
       ctx.moveTo(-radius * 0.9, radius * 0.8);
       ctx.lineTo(-radius * 0.7, radius * 0.8);
       ctx.lineTo(-radius * 0.8, radius * 1.5);
       ctx.fill();
       // Same for right
       ctx.beginPath();
       ctx.moveTo(radius * 0.9, radius * 0.8);
       ctx.lineTo(radius * 0.7, radius * 0.8);
       ctx.lineTo(radius * 0.8, radius * 1.5);
       ctx.fill();
    }
  }
  // 'wheels' has no special overlay here for simplicity or could add small circles if needed.
  ctx.restore();
}

/**
 * Draw shield bar and active shield dome.
 */
function drawShield(ctx, bot, radius) {
  if (bot.shieldHp > 0) {
    // Shield bar (thin cyan right above HP bar)
    const barW = 48;
    const barH = 4;
    const bx = -barW / 2;
    const by = -radius - 26; // Above HP bar
    
    ctx.fillStyle = 'rgba(10, 14, 24, 0.8)';
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    
    const shieldPct = bot.shieldHp / (bot.maxShieldHp || 50);
    ctx.fillStyle = '#6eb5ff'; // Cyan
    ctx.fillRect(bx, by, barW * shieldPct, barH);
    
    // Active shield dome if module is active or shield is high? 
    // Task says: "active shield dome". Assuming it means when shield module is active OR just visualizing the shield.
    // Let's draw a faint dome if shieldHp > 0.
    ctx.save();
    ctx.globalAlpha = 0.3;
    const grad = ctx.createRadialGradient(0, 0, radius * 0.8, 0, 0, radius + 15);
    grad.addColorStop(0, 'rgba(110, 181, 255, 0)');
    grad.addColorStop(1, 'rgba(110, 181, 255, 0.6)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Draw status effects: Burn flames, EMP static, Overdrive aura.
 */
function drawStatusEffects(ctx, bot, radius, timeSec) {
  // Burn flames
  if (bot.burnTimer > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 123, 41, 0.7)';
    for(let i=0; i<3; i++) {
      const ox = (Math.random() - 0.5) * radius;
      const oy = (Math.random() - 0.5) * radius;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox - 4, oy + 8);
      ctx.lineTo(ox + 4, oy + 8);
      ctx.fill();
    }
    ctx.restore();
  }
  
  // EMP static
  if (bot.empSlowTimer > 0) {
    ctx.save();
    ctx.strokeStyle = '#b388ff';
    ctx.lineWidth = 1;
    for(let i=0; i<5; i++) {
      const a1 = Math.random() * Math.PI * 2;
      const r1 = radius + 5;
      const a2 = a1 + (Math.random() - 0.5);
      const r2 = radius + 15;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a1)*r1, Math.sin(a1)*r1);
      ctx.lineTo(Math.cos(a2)*r2, Math.sin(a2)*r2);
      ctx.stroke();
    }
    ctx.restore();
  }
  
  // Overdrive golden aura
  if (bot.overdriveTimer > 0) {
    ctx.save();
    const pulse = 0.6 + Math.sin(timeSec * 10) * 0.4;
    ctx.strokeStyle = `rgba(240, 180, 90, ${pulse})`;
    ctx.lineWidth = 3;
    ctx.shadowColor = '#f0b45a';
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Draw proximity mines.
 */
function drawMines(ctx, mines, timeSec) {
  for (const m of mines) {
    ctx.save();
    ctx.translate(m.x, m.y);
    
    // Metallic disc
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 12);
    grad.addColorStop(0, '#8899aa');
    grad.addColorStop(1, '#334455');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    
    // Pulsing armed ring (red/amber)
    const pulse = 0.5 + Math.sin(timeSec * 8) * 0.5;
    ctx.strokeStyle = `rgba(255, ${m.armed ? 100 : 50}, 50, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
    
    ctx.restore();
  }
}

/**
 * Draw arena power-ups (pickups) — v3: supply crates, battery cells & temp upgrade pods.
 */
function drawPickups(ctx, pickups, timeSec) {
  for (const p of pickups) {
    const bob = Math.sin(timeSec * 2.5 + p.x * 0.1) * 3;
    const pulse = 0.7 + 0.3 * Math.sin(timeSec * 4 + p.y);

    // Per-kind visual config (v3 supplies & temp upgrade pods)
    let fill, glow, icon;
    switch (p.kind) {
      case "ammo_crate":   fill = "#f0b45a"; glow = "#ffd98a"; icon = "🔫"; break; // amber/gold military crate
      case "battery_cell": fill = "#3ddbc4"; glow = "#7afce8"; icon = "🔋"; break; // glowing teal battery pack
      case "rapid_fire":   fill = "#ff8a3d"; glow = "#ffb066"; icon = "🔥"; break; // fiery orange hex pod
      case "heavy_armor":  fill = "#6ea8dc"; glow = "#9fd0ff"; icon = "🛡️"; break; // steel-blue hex pod
      case "vampiric":     fill = "#d44a5a"; glow = "#ff7a8a"; icon = "🩸"; break; // crimson hex pod
      case "medkit":       fill = "#5ad47a"; glow = "#8afca6"; icon = "+";    break;
      case "overdrive":    fill = "#f0b45a"; glow = "#ffd98a"; icon = "⚡";   break;
      case "shield_cell":  fill = "#6eb5ff"; glow = "#a8d4ff"; icon = "🛡️";  break;
      default:             fill = "#e8ecf4"; glow = "#ffffff"; icon = "?";    break;
    }

    ctx.save();
    ctx.translate(p.x, p.y + bob);

    // Glow aura
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
    grad.addColorStop(0, glow + "cc");
    grad.addColorStop(1, glow + "00");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();

    // Supply crates render as boxes; temp upgrades & tactical pickups as hex pods
    if (p.kind === "ammo_crate" || p.kind === "battery_cell") {
      const bw = 20, bh = 16;
      ctx.fillStyle = fill;
      ctx.strokeStyle = glow;
      ctx.lineWidth = 2;
      ctx.shadowColor = glow;
      ctx.shadowBlur = 8 * pulse;
      ctx.beginPath();
      if (ctx.roundRect) { ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 3); }
      else { ctx.rect(-bw / 2, -bh / 2, bw, bh); }
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      if (p.kind === "ammo_crate") {
        ctx.strokeStyle = "#8a5a1a";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-bw / 2 + 3, -bh / 2);
        ctx.lineTo(-bw / 2 + 3, bh / 2);
        ctx.moveTo(bw / 2 - 3, -bh / 2);
        ctx.lineTo(bw / 2 - 3, bh / 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = glow;
        ctx.fillRect(-3, -bh / 2 - 4, 6, 4);
      }
    } else {
      // Hex pod for tactical/temp upgrades
      const r = 15;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + Math.PI / 6;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.strokeStyle = glow;
      ctx.lineWidth = 2;
      ctx.shadowColor = glow;
      ctx.shadowBlur = 10 * pulse;
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // Icon glyph
    ctx.fillStyle = "#1a1f2e";
    ctx.font = "bold 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(icon, 0, 1);

    ctx.restore();
  }
}

/**
 * Draw Live Tactical Sensor Overlay.
 */
function drawSensorOverlay(ctx, bot, enemy, obstacles, timeSec) {
  if (!bot.sensors || bot.sensors.length === 0) return;
  
  ctx.save();
  
  // Radar range rings
  if (bot.sensors.includes('radar')) {
    ctx.strokeStyle = 'rgba(110, 181, 255, 0.3)';
    ctx.lineWidth = 1;
    const maxRange = 200; // Example range
    for(let r=50; r<=maxRange; r+=50) {
      ctx.beginPath();
      ctx.arc(bot.x, bot.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  
  // Lidar hazard/obstacle warning rays
  if (bot.sensors.includes('lidar')) {
    ctx.strokeStyle = 'rgba(61, 154, 122, 0.5)';
    ctx.setLineDash([4, 4]);
    for (const obs of obstacles) {
      // Simple ray to obstacle center
      ctx.beginPath();
      ctx.moveTo(bot.x, bot.y);
      const cx = obs.r !== undefined ? obs.x : obs.x + obs.w/2;
      const cy = obs.r !== undefined ? obs.y : obs.y + obs.h/2;
      ctx.lineTo(cx, cy);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  
  // Dashed aim/target vectors
  if (enemy) {
    ctx.strokeStyle = 'rgba(255, 100, 100, 0.6)';
    ctx.setLineDash([8, 4]);
    ctx.beginPath();
    ctx.moveTo(bot.x, bot.y);
    ctx.lineTo(enemy.x, enemy.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  
  // Small floating active-rule labels above each bot
  if (bot.activeRuleLabel) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(bot.activeRuleLabel, bot.x, bot.y - bot.radius - 35);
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

  function draw(sim, { showSensors = false } = {}) {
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

    // 2. Animated terrain overlays (New Requirement)
    for (const t of sim.terrains || []) {
      ctx.save();
      if (t.kind === 'ice') {
        // Shimmering frost panels
        ctx.fillStyle = `rgba(200, 240, 255, ${0.2 + Math.sin(nowSec * 2) * 0.1})`;
        if (t.shape === 'rect') ctx.fillRect(t.x, t.y, t.w, t.h);
        else { ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI*2); ctx.fill(); }
      } else if (t.kind === 'mud') {
        // Bubbling olive-green pools
        ctx.fillStyle = `rgba(100, 120, 50, 0.4)`;
        if (t.shape === 'circle') {
           ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI*2); ctx.fill();
           // Bubbles
           ctx.fillStyle = 'rgba(150, 180, 80, 0.6)';
           for(let i=0; i<3; i++) {
             const bx = t.x + Math.sin(nowSec + i)*t.r*0.5;
             const by = t.y + Math.cos(nowSec + i)*t.r*0.5;
             ctx.beginPath(); ctx.arc(bx, by, 4 + Math.sin(nowSec*3+i)*2, 0, Math.PI*2); ctx.fill();
           }
        }
      } else if (t.kind === 'boost') {
        // Animated chevron speed pads
        ctx.strokeStyle = `rgba(110, 181, 255, ${0.5 + Math.sin(nowSec * 5) * 0.3})`;
        ctx.lineWidth = 3;
        if (t.shape === 'rect') {
           // Draw arrows moving up/down
           const offset = (nowSec * 50) % 20;
           for(let y=t.y; y<t.y+t.h; y+=20) {
             ctx.beginPath();
             ctx.moveTo(t.x + t.w/2 - 10, y + offset);
             ctx.lineTo(t.x + t.w/2, y + offset - 10);
             ctx.lineTo(t.x + t.w/2 + 10, y + offset);
             ctx.stroke();
           }
        }
      } else if (t.kind === 'lava') {
        // Pulsing lava core (Enhanced version of existing hazard)
        const pulse = 0.85 + Math.sin(nowSec * 4) * 0.15;
        const grad = ctx.createRadialGradient(t.x, t.y, 6, t.x, t.y, t.r);
        grad.addColorStop(0, `rgba(255, 110, 20, ${0.48 * pulse})`);
        grad.addColorStop(0.75, `rgba(200, 35, 0, ${0.32 * pulse})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (t.kind === 'energy') {
        // Rotating teal energy rings
        ctx.translate(t.x, t.y);
        ctx.rotate(nowSec * 0.8);
        ctx.strokeStyle = 'rgba(77, 240, 192, 0.6)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, t.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // 3. Obstacles — kind-aware rendering (v3: cover, destructible, reflector)
    for (const obs of sim.obstacles || []) {
      if (obs.destroyed) continue; // Skip destroyed obstacles!

      const kind = obs.kind || 'cover';

      if (kind === 'destructible') {
        // Destructible barricade: hazard stripes, crack lines as HP drops, mini HP bar
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetX = 3;
        ctx.shadowOffsetY = 4;

        const hpRatio = (obs.maxHp && obs.hp !== undefined) ? Math.max(0, obs.hp / obs.maxHp) : 1;
        const damage = 1 - hpRatio;

        if (obs.r !== undefined) {
          // Circle barricade
          const grad = ctx.createRadialGradient(obs.x - obs.r * 0.3, obs.y - obs.r * 0.3, 0, obs.x, obs.y, obs.r);
          grad.addColorStop(0, '#8a7a50');
          grad.addColorStop(1, '#4a3d20');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,200,60,0.35)';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Hazard stripes (diagonal yellow/black)
          ctx.save();
          ctx.clip();
          ctx.strokeStyle = `rgba(240,180,90,${0.5 + damage * 0.3})`;
          ctx.lineWidth = 3;
          for (let i = -obs.r * 2; i < obs.r * 2; i += 10) {
            ctx.beginPath();
            ctx.moveTo(obs.x + i, obs.y - obs.r);
            ctx.lineTo(obs.x + i + obs.r * 2, obs.y + obs.r);
            ctx.stroke();
          }
          ctx.restore();

          // Crack lines proportional to damage
          if (damage > 0.15) {
            ctx.strokeStyle = `rgba(30,20,10,${0.6 + damage * 0.4})`;
            ctx.lineWidth = 1.5;
            const numCracks = Math.ceil(damage * 5);
            for (let c = 0; c < numCracks; c++) {
              const a1 = (c / numCracks) * Math.PI * 2 + 0.3;
              ctx.beginPath();
              ctx.moveTo(obs.x, obs.y);
              const mx = obs.x + Math.cos(a1) * obs.r * 0.5;
              const my = obs.y + Math.sin(a1) * obs.r * 0.5;
              ctx.lineTo(mx, my);
              ctx.lineTo(mx + Math.cos(a1 + 0.5) * obs.r * 0.4, my + Math.sin(a1 + 0.5) * obs.r * 0.4);
              ctx.stroke();
            }
          }
        } else {
          // Rect barricade
          const grad = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.w, obs.y + obs.h);
          grad.addColorStop(0, '#8a7a50');
          grad.addColorStop(1, '#4a3d20');
          ctx.fillStyle = grad;
          ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
          ctx.strokeStyle = 'rgba(255,200,60,0.35)';
          ctx.lineWidth = 2;
          ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

          // Hazard stripes
          ctx.save();
          ctx.beginPath();
          ctx.rect(obs.x, obs.y, obs.w, obs.h);
          ctx.clip();
          ctx.strokeStyle = `rgba(240,180,90,${0.5 + damage * 0.3})`;
          ctx.lineWidth = 3;
          const maxDim = Math.max(obs.w, obs.h) * 2;
          for (let i = -maxDim; i < maxDim; i += 10) {
            ctx.beginPath();
            ctx.moveTo(obs.x + i, obs.y);
            ctx.lineTo(obs.x + i + obs.h, obs.y + obs.h);
            ctx.stroke();
          }
          ctx.restore();

          // Crack lines
          if (damage > 0.15) {
            ctx.strokeStyle = `rgba(30,20,10,${0.6 + damage * 0.4})`;
            ctx.lineWidth = 1.5;
            const cx = obs.x + obs.w / 2, cy = obs.y + obs.h / 2;
            const numCracks = Math.ceil(damage * 5);
            for (let c = 0; c < numCracks; c++) {
              const a1 = (c / numCracks) * Math.PI * 2 + 0.3;
              ctx.beginPath();
              ctx.moveTo(cx, cy);
              const mx = cx + Math.cos(a1) * Math.min(obs.w, obs.h) * 0.4;
              const my = cy + Math.sin(a1) * Math.min(obs.w, obs.h) * 0.4;
              ctx.lineTo(mx, my);
              ctx.stroke();
            }
          }
        }

        // Mini HP bar when damaged
        if (hpRatio < 1) {
          const barW = obs.r ? obs.r * 2 : obs.w;
          const barX = obs.r ? obs.x - obs.r : obs.x;
          const barY = obs.r ? obs.y - obs.r - 8 : obs.y - 8;
          ctx.fillStyle = 'rgba(0,0,0,0.6)';
          ctx.fillRect(barX, barY, barW, 4);
          const hpColor = hpRatio > 0.5 ? '#5ad47a' : hpRatio > 0.25 ? '#f0b45a' : '#d46a6a';
          ctx.fillStyle = hpColor;
          ctx.fillRect(barX, barY, barW * hpRatio, 4);
        }

        ctx.restore();

      } else if (kind === 'reflector') {
        // Reflector pillar: glowing crystalline cyan-violet facet borders
        ctx.save();
        const pulse = 0.7 + 0.3 * Math.sin(nowSec * 3 + obs.x * 0.05);

        if (obs.r !== undefined) {
          const grad = ctx.createRadialGradient(obs.x, obs.y, 0, obs.x, obs.y, obs.r);
          grad.addColorStop(0, `rgba(110,235,210,${0.6 * pulse})`);
          grad.addColorStop(0.6, `rgba(140,180,255,${0.4 * pulse})`);
          grad.addColorStop(1, `rgba(179,136,255,${0.3 * pulse})`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
          ctx.fill();

          // Glowing crystal edge
          ctx.shadowColor = `rgba(110,235,210,${0.8 * pulse})`;
          ctx.shadowBlur = 14;
          ctx.strokeStyle = `rgba(179,136,255,${0.7 * pulse})`;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.shadowBlur = 0;

          // Facet lines
          ctx.strokeStyle = `rgba(200,240,255,${0.3 * pulse})`;
          ctx.lineWidth = 1;
          for (let i = 0; i < 6; i++) {
            const a = (Math.PI / 3) * i;
            ctx.beginPath();
            ctx.moveTo(obs.x, obs.y);
            ctx.lineTo(obs.x + Math.cos(a) * obs.r, obs.y + Math.sin(a) * obs.r);
            ctx.stroke();
          }
        } else {
          const grad = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.w, obs.y + obs.h);
          grad.addColorStop(0, `rgba(110,235,210,${0.6 * pulse})`);
          grad.addColorStop(0.5, `rgba(140,180,255,${0.5 * pulse})`);
          grad.addColorStop(1, `rgba(179,136,255,${0.6 * pulse})`);
          ctx.fillStyle = grad;
          ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

          // Glowing crystal edge
          ctx.shadowColor = `rgba(110,235,210,${0.8 * pulse})`;
          ctx.shadowBlur = 14;
          ctx.strokeStyle = `rgba(179,136,255,${0.7 * pulse})`;
          ctx.lineWidth = 2.5;
          ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
          ctx.shadowBlur = 0;

          // Facet lines inside rect
          ctx.strokeStyle = `rgba(200,240,255,${0.3 * pulse})`;
          ctx.lineWidth = 1;
          const cx = obs.x + obs.w / 2, cy = obs.y + obs.h / 2;
          for (let i = 0; i < 4; i++) {
            const a = (Math.PI / 2) * i + Math.PI / 4;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(a) * Math.max(obs.w, obs.h), cy + Math.sin(a) * Math.max(obs.w, obs.h));
            ctx.stroke();
          }
        }

        ctx.restore();

      } else {
        // Default 'cover' — original metallic beveled rendering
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
    }

    // 4. Mines & Pickups (New layers)
    drawMines(ctx, sim.mines || [], nowSec);
    drawPickups(ctx, sim.pickups || [], nowSec);

    // 5. Bots
    for (const bot of sim.bots || []) {
      if (bot.hp <= 0) continue;
      const ringColor = TEAM_COLORS[bot.id] || bot.accentColor || '#6eb5ff';

      // Vision cone (drawn underneath the bot body)
      drawVisionCone(ctx, bot, showSensors);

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

      // Drivetrain indicators (New)
      drawDrivetrain(ctx, bot.drivetrain, bot.radius, nowSec);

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

      // Sawblade forward slash arc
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
      
      // Shield bar & dome (New)
      drawShield(ctx, bot, bot.radius);
      
      // Status effects: Burn, EMP, Overdrive (New)
      drawStatusEffects(ctx, bot, bot.radius, nowSec);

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

      // v3: Temp Upgrade rings/badges around bots
      if (bot.tempUpgrades) {
        const tu = bot.tempUpgrades;
        // rapid_fire: orange spark ring
        if (tu.rapid_fire > 0) {
          ctx.save();
          ctx.strokeStyle = `rgba(255,138,61,${0.6 + 0.3 * Math.sin(nowSec * 8)})`;
          ctx.lineWidth = 3;
          ctx.shadowColor = '#ff8a3d';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(bot.x, bot.y, bot.radius + 12, 0, Math.PI * 2);
          ctx.stroke();
          // Spark particles
          for (let s = 0; s < 4; s++) {
            const sa = nowSec * 5 + (Math.PI / 2) * s;
            const sx = bot.x + Math.cos(sa) * (bot.radius + 14);
            const sy = bot.y + Math.sin(sa) * (bot.radius + 14);
            ctx.fillStyle = '#ffb066';
            ctx.beginPath();
            ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        // heavy_armor: thick cyan shield-plate ring
        if (tu.heavy_armor > 0) {
          ctx.save();
          ctx.strokeStyle = `rgba(110,235,210,${0.5 + 0.2 * Math.sin(nowSec * 4)})`;
          ctx.lineWidth = 5;
          ctx.shadowColor = '#6eebd2';
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(bot.x, bot.y, bot.radius + 16, 0, Math.PI * 2);
          ctx.stroke();
          // Plate segments
          for (let p = 0; p < 6; p++) {
            const pa = (Math.PI / 3) * p + nowSec * 0.5;
            const px = bot.x + Math.cos(pa) * (bot.radius + 16);
            const py = bot.y + Math.sin(pa) * (bot.radius + 16);
            ctx.fillStyle = '#9ffce8';
            ctx.beginPath();
            ctx.arc(px, py, 3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        // vampiric: crimson glow aura
        if (tu.vampiric > 0) {
          ctx.save();
          const vGrad = ctx.createRadialGradient(bot.x, bot.y, bot.radius * 0.5, bot.x, bot.y, bot.radius + 20);
          vGrad.addColorStop(0, `rgba(212,74,90,${0.15 + 0.1 * Math.sin(nowSec * 3)})`);
          vGrad.addColorStop(1, 'rgba(212,74,90,0)');
          ctx.fillStyle = vGrad;
          ctx.beginPath();
          ctx.arc(bot.x, bot.y, bot.radius + 20, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(255,122,138,${0.4 + 0.2 * Math.sin(nowSec * 5)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(bot.x, bot.y, bot.radius + 10, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // v3: Ammo empty badge "⚠️ LEEG" above bot
      if (bot.maxAmmo !== null && bot.ammo <= 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(212,106,106,0.9)';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText('⚠️ LEEG', bot.x, by - 4);
        ctx.restore();
      }

      // v3: Low battery pulsing icon
      if (bot.lowBattery) {
        ctx.save();
        const bPulse = 0.6 + 0.4 * Math.sin(nowSec * 6);
        ctx.fillStyle = `rgba(61,219,196,${bPulse})`;
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText('🔋!', bot.x + bot.radius + 4, by - 2);
        ctx.restore();
      }

      // Lost-enemy '?' marker (pulsing at last known position)
      drawLostEnemyMarker(ctx, bot, nowSec);

      // Sensor Overlay (New)
      if (showSensors) {
         const enemy = sim.bots.find(b => b.id !== bot.id && b.hp > 0);
         drawSensorOverlay(ctx, bot, enemy, sim.obstacles || [], nowSec);
      }
    }

    // 6. Projectiles
    for (const p of sim.projectiles || []) {
      ctx.save();
      ctx.translate(p.x, p.y);
      const ang = Math.atan2(p.vy, p.vx);
      ctx.rotate(ang);
      if (p.splashRadius > 0 || p.splash > 0) {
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

    // 7. Railgun beams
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

    // 8. Muzzle flashes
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

    // 9. Expanding shockwave rings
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

    // 10. Sparks & explosion particles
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

    // 11. Floating damage & status numbers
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

    // 12. Subtle vignette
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
    render: draw,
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
      // Gentle showcase sway
      ctx.rotate(Math.sin(t * 1.1) * 0.42);

      // Drivetrain (New for Preview)
      drawDrivetrain(ctx, currentBot.drivetrain, radius, t);

      // Mobility extra thruster puffs for preview
      const extras = currentBot.mobilityExtras || [];
      if (extras.includes('reverse_gear')) {
        ctx.save();
        const puffAlpha = 0.3 + 0.2 * Math.sin(t * 12);
        ctx.fillStyle = `rgba(255, 160, 80, ${puffAlpha})`;
        for (let i = -1; i <= 1; i += 2) {
          ctx.beginPath();
          ctx.arc(i * radius * 0.5, radius * 1.1 + Math.sin(t * 15 + i) * 3, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (extras.includes('strafe_thrusters')) {
        ctx.save();
        const puffAlpha = 0.3 + 0.2 * Math.sin(t * 10);
        ctx.fillStyle = `rgba(110, 200, 255, ${puffAlpha})`;
        for (let i = -1; i <= 1; i += 2) {
          ctx.beginPath();
          ctx.arc(i * (radius + 6), Math.sin(t * 8) * 2, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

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

      // Mounted weapon (All 6 supported via drawMountedWeapon update)
      drawMountedWeapon(ctx, currentBot.weapon, radius, t, Math.sin(t * 3) > 0.7);
      
      // Shield Aura (New for Preview - simulating shieldHp > 0)
      // We pass a mock bot object to drawShield
      drawShield(ctx, { shieldHp: 10, maxShieldHp: 10 }, radius);
      
      // Sensor Glow (New for Preview)
      if (currentBot.sensors && currentBot.sensors.length > 0) {
         ctx.save();
         ctx.strokeStyle = 'rgba(110, 181, 255, 0.4)';
         ctx.lineWidth = 1;
         ctx.setLineDash([4,4]);
         ctx.beginPath();
         ctx.arc(0, 0, radius + 20, 0, Math.PI*2);
         ctx.stroke();
         ctx.restore();
      }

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