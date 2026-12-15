// multi-game/bot-arena/renderer.js — High-craft 60fps HTML5 Canvas renderer

import { getChassis } from './parts.js';
import { getArena, ARENA_SIZE } from './arenas.js';

const TEAM_COLORS = {
  A: '#3d9a7a', // Slot A (Teal)
  B: '#6eb5ff'  // Slot B (Blue)
};

/**
 * Create an arena renderer instance.
 * @param {HTMLCanvasElement} canvas 
 */
export function createArenaRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  
  let dpr = window.devicePixelRatio || 1;
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  // Assets cache
  const images = {
    bots: {},
    arenas: {}
  };
  let assetsLoaded = false;

  // Internal state for effects not in sim
  let timeAccumulator = 0;

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    // We want a square canvas that fits the parent
    const size = Math.min(rect.width, rect.height);
    
    dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;

    // Calculate scale to map 600x600 logical arena to physical canvas
    scale = (size / ARENA_SIZE) * dpr;
    offsetX = 0;
    offsetY = 0;
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null); // Graceful fallback
      img.src = src;
    });
  }

  async function preloadAssets() {
    const chassisIds = ['scout', 'tank', 'sniper', 'striker'];
    const arenaIds = ['colosseum', 'lava', 'neon', 'dome'];

    // Preload bots
    await Promise.all(chassisIds.map(async (id) => {
      const ch = getChassis(id);
      if (ch && ch.sprite) {
        images.bots[id] = await loadImage(ch.sprite);
      }
    }));

    // Preload arenas
    await Promise.all(arenaIds.map(async (id) => {
      const ar = getArena(id);
      if (ar && ar.floor) {
        images.arenas[id] = await loadImage(ar.floor);
      }
    }));

    assetsLoaded = true;
  }

  function draw(sim) {
    timeAccumulator += 1/60; // Fixed step approximation for visuals if needed, or use performance.now()

    ctx.save();
    
    // Clear background
    ctx.fillStyle = '#1a1f2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Apply scaling and screen shake
    let shakeX = 0;
    let shakeY = 0;
    if (sim.screenShake > 0) {
      shakeX = (Math.random() - 0.5) * sim.screenShake * 2;
      shakeY = (Math.random() - 0.5) * sim.screenShake * 2;
    }

    ctx.translate(offsetX + shakeX, offsetY + shakeY);
    ctx.scale(scale, scale);

    drawArenaFloor(ctx, sim);
    drawHazards(ctx, sim);
    drawObstacles(ctx, sim);
    
    // Sort entities by Y for pseudo-depth (optional, but nice)
    const entities = [...sim.bots, ...sim.projectiles].sort((a, b) => a.y - b.y);
    
    // Draw under-glow first for all bots
    for (const bot of sim.bots) {
      drawBotUnderglow(ctx, bot);
    }

    for (const ent of entities) {
      if (ent.hp !== undefined && ent.maxHp !== undefined) {
        drawBot(ctx, ent);
      } else {
        drawProjectile(ctx, ent);
      }
    }

    drawBeams(ctx, sim);
    drawParticles(ctx, sim);
    drawFloatingTexts(ctx, sim);
    
    // Vignette overlay
    drawVignette(ctx);

    ctx.restore();
  }

  function drawArenaFloor(ctx, sim) {
    const img = images.arenas[sim.arenaId];
    if (img) {
      ctx.drawImage(img, 0, 0, ARENA_SIZE, ARENA_SIZE);
    } else {
      // Fallback grid
      ctx.fillStyle = '#242b3d';
      ctx.fillRect(0, 0, ARENA_SIZE, ARENA_SIZE);
      ctx.strokeStyle = '#3d4660';
      ctx.lineWidth = 1;
      for (let i = 0; i <= ARENA_SIZE; i += 50) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, ARENA_SIZE); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(ARENA_SIZE, i); ctx.stroke();
      }
    }
  }

  function drawVignette(ctx) {
    const gradient = ctx.createRadialGradient(300, 300, 100, 300, 300, 424);
    gradient.addColorStop(0, 'rgba(0,0,0,0)');
    gradient.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, ARENA_SIZE, ARENA_SIZE);
  }

  function drawHazards(ctx, sim) {
    const time = performance.now() / 1000;
    
    for (const h of sim.hazards) {
      ctx.save();
      if (h.kind === 'lava') {
        // Pulsing magma glow
        const pulse = Math.sin(time * 3) * 0.1 + 0.9;
        const grad = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, h.r);
        grad.addColorStop(0, `rgba(255, 69, 0, ${0.8 * pulse})`);
        grad.addColorStop(0.7, `rgba(139, 0, 0, ${0.6 * pulse})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (h.kind === 'energy') {
        // Rotating teal field
        ctx.translate(h.x, h.y);
        ctx.rotate(time * 0.5);
        
        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, h.r);
        grad.addColorStop(0, 'rgba(61, 154, 122, 0.4)');
        grad.addColorStop(1, 'rgba(61, 154, 122, 0)');
        
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, h.r, 0, Math.PI * 2);
        ctx.fill();

        // Rotating ring
        ctx.strokeStyle = 'rgba(110, 181, 255, 0.6)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 20]);
        ctx.beginPath();
        ctx.arc(0, 0, h.r - 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
  }

  function drawObstacles(ctx, sim) {
    for (const obs of sim.obstacles) {
      ctx.save();
      
      // Drop shadow
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetX = 5;
      ctx.shadowOffsetY = 5;

      if (obs.r !== undefined) {
        // Beveled metallic circle
        const grad = ctx.createRadialGradient(obs.x - obs.r*0.3, obs.y - obs.r*0.3, 0, obs.x, obs.y, obs.r);
        grad.addColorStop(0, '#5a6685');
        grad.addColorStop(1, '#2d3548');
        
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
        ctx.fill();
        
        // Rim highlight
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.lineWidth = 2;
        ctx.stroke();

      } else {
        // Beveled metallic rect
        const grad = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.w, obs.y + obs.h);
        grad.addColorStop(0, '#5a6685');
        grad.addColorStop(1, '#2d3548');
        
        ctx.fillStyle = grad;
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.lineWidth = 2;
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
      }
      
      ctx.restore();
    }
  }

  function drawBotUnderglow(ctx, bot) {
    const color = TEAM_COLORS[bot.id];
    const grad = ctx.createRadialGradient(bot.x, bot.y + bot.radius*0.5, 0, bot.x, bot.y + bot.radius*0.5, bot.radius * 1.5);
    grad.addColorStop(0, `${color}80`); // 50% opacity
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bot.x, bot.y + bot.radius*0.5, bot.radius * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBot(ctx, bot) {
    ctx.save();
    ctx.translate(bot.x, bot.y);
    
    // Sprites face UP (12 o'clock). angle=0 is RIGHT (+X).
    // So we rotate by angle + PI/2
    ctx.rotate(bot.angle + Math.PI / 2);

    const img = images.bots[bot.chassisId]; // Use chassisId from sim.js
    
    if (img) {
      ctx.drawImage(img, -bot.radius * 1.5, -bot.radius * 1.5, bot.radius * 3, bot.radius * 3);
    } else {
      // Fallback vector robot
      ctx.fillStyle = TEAM_COLORS[bot.id];
      ctx.beginPath();
      ctx.arc(0, 0, bot.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Shield bubble
    if (bot.activeModules.shield) {
      ctx.strokeStyle = 'rgba(61, 154, 122, 0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, bot.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      
      // Inner glow
      const grad = ctx.createRadialGradient(0, 0, bot.radius, 0, 0, bot.radius + 8);
      grad.addColorStop(0, 'rgba(61, 154, 122, 0)');
      grad.addColorStop(1, 'rgba(61, 154, 122, 0.4)');
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // EMP stun arcs
    if (bot.activeModules.emp) {
      ctx.strokeStyle = '#d46a6a';
      ctx.lineWidth = 2;
      for(let i=0; i<3; i++) {
        const angle = Math.random() * Math.PI * 2;
        const r1 = bot.radius + 5;
        const r2 = bot.radius + 15;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle)*r1, Math.sin(angle)*r1);
        ctx.lineTo(Math.cos(angle)*r2, Math.sin(angle)*r2);
        ctx.stroke();
      }
    }

    // Turbo thruster flame trail
    if (bot.activeModules.turbo) {
      // Flame points opposite to angle. Since we are rotated by angle+PI/2, "up" is forward.
      // So flame is at the bottom of the local coordinate system.
      ctx.fillStyle = '#f0b45a';
      ctx.beginPath();
      ctx.moveTo(-8, bot.radius);
      ctx.lineTo(8, bot.radius);
      ctx.lineTo(0, bot.radius + 15 + Math.random() * 10);
      ctx.fill();
    }

    // Sawblade slash arc (if weapon is melee and recently fired - we can approximate by checking cooldown)
    if (bot.weapon.kind === 'melee' && bot.cooldowns.weapon > bot.weapon.cooldown * 0.5) {
      ctx.save();
      ctx.rotate(bot.angle); // Slash in facing direction
      ctx.strokeStyle = '#f0b45a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, bot.radius + 10, -Math.PI/4, Math.PI/4);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // HP Bar (drawn without rotation)
    const hpPct = Math.max(0, bot.hp / bot.maxHp);
    const barW = 40;
    const barH = 6;
    const bx = bot.x - barW/2;
    const by = bot.y - bot.radius - 15;

    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    
    ctx.fillStyle = hpPct > 0.5 ? '#3d9a7a' : (hpPct > 0.2 ? '#f0b45a' : '#d46a6a');
    ctx.fillRect(bx, by, barW * hpPct, barH);
  }

  function drawProjectile(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    
    // Rocket smoke/flame trail
    if (p.splash > 0) {
      const angle = Math.atan2(p.vy, p.vx);
      ctx.rotate(angle);
      
      // Trail
      ctx.fillStyle = 'rgba(150, 150, 150, 0.5)';
      ctx.beginPath();
      ctx.arc(-15, 0, 8, 0, Math.PI*2);
      ctx.fill();
      
      // Flame
      ctx.fillStyle = '#d46a6a';
      ctx.beginPath();
      ctx.moveTo(-5, -4);
      ctx.lineTo(-20 - Math.random()*10, 0);
      ctx.lineTo(-5, 4);
      ctx.fill();
      
      // Rocket body
      ctx.fillStyle = '#eee';
      ctx.fillRect(-5, -3, 15, 6);
      ctx.beginPath();
      ctx.moveTo(10, -3);
      ctx.lineTo(15, 0);
      ctx.lineTo(10, 3);
      ctx.fill();
      
    } else {
      // Plasma bolt
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      
      // Core
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 0, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    
    ctx.restore();
  }

  function drawBeams(ctx, sim) {
    for (const b of sim.beams) {
      ctx.save();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 4 * (b.life / 0.3); // Fade out thickness
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 15;
      
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      
      // Bright core
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1 * (b.life / 0.3);
      ctx.stroke();
      
      ctx.restore();
    }
  }

  function drawParticles(ctx, sim) {
    for (const p of sim.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawFloatingTexts(ctx, sim) {
    for (const ft of sim.floatingTexts) {
      ctx.save();
      // Float up based on life (assuming max life is 1.0)
      const yOffset = (1.0 - ft.life) * 30;
      
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 14px sans-serif'; // Slightly smaller for mobile
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 3;
      
      const drawText = (text) => {
        ctx.strokeText(text, ft.x, ft.y - yOffset);
        ctx.fillText(text, ft.x, ft.y - yOffset);
      };
      
      drawText(ft.text);
      ctx.restore();
    }
  }

  // Initial setup
  resize();
  window.addEventListener('resize', resize);

  return {
    draw,
    preloadAssets,
    resize
  };
}
