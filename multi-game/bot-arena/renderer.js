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
 * Draw arena power-ups (pickups).
 */
function drawPickups(ctx, pickups, timeSec) {
  for (const p of pickups) {
    ctx.save();
    // Floating bobbing
    const bob = Math.sin(timeSec * 3 + p.x) * 5;
    ctx.translate(p.x, p.y + bob);
    
    // Glowing hexagonal token
    ctx.shadowColor = p.kind === 'medkit' ? '#3d9a7a' : p.kind === 'overdrive' ? '#f0b45a' : '#6eb5ff';
    ctx.shadowBlur = 10;
    ctx.fillStyle = 'rgba(20, 30, 40, 0.8)';
    ctx.strokeStyle = ctx.shadowColor;
    ctx.lineWidth = 2;
    
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3;
      const px = Math.cos(angle) * 14;
      const py = Math.sin(angle) * 14;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    
    // Icon
    ctx.fillStyle = '#fff';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let icon = '+';
    if (p.kind === 'overdrive') icon = '⚡';
    if (p.kind === 'shield_cell') icon = '🛡️'; // Fallback to text shield if emoji fails in canvas, but task asks for emoji.
    ctx.fillText(icon, 0, 0);
    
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

    // 4. Mines & Pickups (New layers)
    drawMines(ctx, sim.mines || [], nowSec);
    drawPickups(ctx, sim.pickups || [], nowSec);

    // 5. Bots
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