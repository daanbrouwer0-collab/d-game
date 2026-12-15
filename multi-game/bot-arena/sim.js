// multi-game/bot-arena/sim.js — Pure, deterministic 2D arena auto-battler simulation

import { getChassis, getWeapon, getModule } from './parts.js';
import { getArena, ARENA_SIZE } from './arenas.js';
import { evaluateProgram } from './program.js';

/**
 * Create a seeded pseudo-random number generator (Mulberry32).
 * @param {number} seed - Initial seed value.
 * @returns {function(): number} RNG function returning [0, 1).
 */
export function createRng(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Check if there is a clear line of sight between two points.
 * @param {number} ax
 * @param {number} ay
 * @param {number} bx
 * @param {number} by
 * @param {Array} obstacles - Array of {x,y,r} or {x,y,w,h}
 * @returns {boolean}
 */
export function hasLineOfSight(ax, ay, bx, by, obstacles) {
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return true;

  for (const obs of obstacles) {
    if (obs.r !== undefined) {
      // Circle obstacle: distance from center to line segment < r
      const l2 = dx * dx + dy * dy;
      let t = ((obs.x - ax) * dx + (obs.y - ay) * dy) / l2;
      t = Math.max(0, Math.min(1, t));
      const projX = ax + t * dx;
      const projY = ay + t * dy;
      const dProj = Math.hypot(obs.x - projX, obs.y - projY);
      if (dProj < obs.r) return false;
    } else {
      // Rect obstacle: Liang-Barsky line-rect intersection
      if (lineIntersectsRect(ax, ay, bx, by, obs)) return false;
    }
  }
  return true;
}

/**
 * Check if a line segment intersects an axis-aligned rectangle.
 */
function lineIntersectsRect(x1, y1, x2, y2, rect) {
  const dx = x2 - x1;
  const dy = y2 - y1;

  let tMin = 0;
  let tMax = 1;

  // Check X boundaries
  if (Math.abs(dx) > 1e-8) {
    let t1 = (rect.x - x1) / dx;
    let t2 = (rect.x + rect.w - x1) / dx;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  } else {
    // Line is vertical - check if x is within rect
    if (x1 < rect.x || x1 > rect.x + rect.w) return false;
  }

  // Check Y boundaries
  if (Math.abs(dy) > 1e-8) {
    let t1 = (rect.y - y1) / dy;
    let t2 = (rect.y + rect.h - y1) / dy;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  } else {
    // Line is horizontal - check if y is within rect
    if (y1 < rect.y || y1 > rect.y + rect.h) return false;
  }

  return true;
}

/**
 * Initialize a new battle simulation.
 * @param {object} botConfigA
 * @param {object} botConfigB
 * @param {string} arenaId
 * @param {object} opts - { seed, maxTime }
 */
export function createBattle(botConfigA, botConfigB, arenaId, { seed = 1337, maxTime = 60 } = {}) {
  const arena = getArena(arenaId);
  if (!arena) throw new Error(`Arena not found: ${arenaId}`);

  const chassisA = getChassis(botConfigA.chassis);
  const weaponA = getWeapon(botConfigA.weapon);
  const moduleA = getModule(botConfigA.module);

  const chassisB = getChassis(botConfigB.chassis);
  const weaponB = getWeapon(botConfigB.weapon);
  const moduleB = getModule(botConfigB.module);

  if (!chassisA || !weaponA || !moduleA) throw new Error('Invalid bot A config');
  if (!chassisB || !weaponB || !moduleB) throw new Error('Invalid bot B config');

  const spawnA = arena.spawns[0];
  const spawnB = arena.spawns[1];

  const sim = {
    time: 0,
    maxTime,
    arenaId,
    obstacles: [...arena.obstacles],
    hazards: [...arena.hazards],
    rng: createRng(seed),
    projectiles: [],
    beams: [],
    particles: [],
    floatingTexts: [],
    screenShake: 0,
    battleLog: [],
    winner: null, // 'A', 'B', or 'draw'
    bots: [
      {
        id: 'A',
        name: botConfigA.name || 'Bot A',
        chassisId: botConfigA.chassis, // Added for renderer
        x: spawnA.x,
        y: spawnA.y,
        angle: spawnA.angle,
        hp: chassisA.maxHp,
        maxHp: chassisA.maxHp,
        energy: chassisA.energyMax,
        maxEnergy: chassisA.energyMax,
        regenRate: chassisA.energyRegen,
        speed: chassisA.speed,
        radius: chassisA.radius,
        armor: chassisA.armor,
        weapon: weaponA,
        module: moduleA,
        program: botConfigA.program || [],
        cooldowns: { weapon: 0, module: 0 },
        moduleCooldown: 0, // Mirrors cooldowns.module for program.js compatibility
        activeModules: {},
        stats: { damageDealt: 0, shotsFired: 0, hitsLanded: 0 },
      },
      {
        id: 'B',
        name: botConfigB.name || 'Bot B',
        chassisId: botConfigB.chassis, // Added for renderer
        x: spawnB.x,
        y: spawnB.y,
        angle: spawnB.angle,
        hp: chassisB.maxHp,
        maxHp: chassisB.maxHp,
        energy: chassisB.energyMax,
        maxEnergy: chassisB.energyMax,
        regenRate: chassisB.energyRegen,
        speed: chassisB.speed,
        radius: chassisB.radius,
        armor: chassisB.armor,
        weapon: weaponB,
        module: moduleB,
        program: botConfigB.program || [],
        cooldowns: { weapon: 0, module: 0 },
        moduleCooldown: 0,
        activeModules: {},
        stats: { damageDealt: 0, shotsFired: 0, hitsLanded: 0 },
      }
    ]
  };

  return sim;
}

/**
 * Advance the simulation by dt seconds.
 * @param {object} sim
 * @param {number} dt - Delta time in seconds (clamped to 0.05)
 */
export function stepBattle(sim, dt) {
  if (sim.winner) return;

  // Clamp dt for stability
  const step = Math.min(dt, 0.05);
  sim.time += step;

  // 1. Update hazards and zones
  applyArenaEffects(sim, step);

  // 2. Evaluate programs and determine actions
  const botA = sim.bots[0];
  const botB = sim.bots[1];

  const actionA = evaluateProgram(botA, botB, sim, botA.weapon, botA.module);
  const actionB = evaluateProgram(botB, botA, sim, botB.weapon, botB.module);
  botA.activeRuleLabel = actionA.label || actionA.action;
  botB.activeRuleLabel = actionB.label || actionB.action;

  // 3. Execute actions (movement and combat)
  executeBotAction(sim, botA, botB, actionA, step);
  executeBotAction(sim, botB, botA, actionB, step);

  // 4. Update projectiles and beams
  updateProjectiles(sim, step);
  updateBeams(sim, step);

  // 5. Decay visual effects
  decayEffects(sim, step);

  // 6. Check win conditions
  checkWinCondition(sim);
}

function applyArenaEffects(sim, dt) {
  for (const bot of sim.bots) {
    for (const hazard of sim.hazards) {
      const dist = Math.hypot(bot.x - hazard.x, bot.y - hazard.y);
      if (dist < hazard.r) {
        if (hazard.kind === 'lava') {
          damageBot(sim, bot, hazard.dps * dt, 'Lava');
        } else if (hazard.kind === 'energy') {
          bot.energy = Math.min(bot.maxEnergy, bot.energy + (hazard.energyPerSec || 0) * dt);
          if (hazard.healPerSec) healBot(sim, bot, hazard.healPerSec * dt);
        }
      }
    }
  }
}

function executeBotAction(sim, bot, enemy, actionResult, dt) {
  // Update cooldowns and timers
  updateTimers(bot, dt);

  // Energy regen
  bot.energy = Math.min(bot.maxEnergy, bot.energy + (bot.regenRate || 0) * dt);

  // Apply repair healing over time if active
  if (bot.activeModules.repair) {
    healBot(sim, bot, bot.module.power * dt);
  }

  const action = actionResult.action;

  // Handle Module Activation
  if (action === 'use_module' && bot.cooldowns.module <= 0 && bot.energy >= bot.module.energyCost) {
    activateModule(sim, bot, enemy);
    return;
  }

  // Handle Movement & Combat
  let moveSpeed = bot.speed;

  // Apply turbo speed boost if active
  if (bot.activeModules.turbo) {
    moveSpeed *= bot.module.power; // 1.8x
  }

  // Apply EMP slow if active on this bot
  if (bot.activeModules.emp) {
    moveSpeed *= 0.5;
  }

  switch (action) {
    case 'rush':
      moveToward(sim, bot, enemy.x, enemy.y, moveSpeed, dt);
      break;
    case 'kite':
      moveAwayFrom(sim, bot, enemy.x, enemy.y, moveSpeed, dt);
      break;
    case 'strafe':
      strafeAround(sim, bot, enemy.x, enemy.y, moveSpeed, dt);
      break;
    case 'take_cover': {
      // Move toward nearest obstacle center
      let nearest = null;
      let nearDist = Infinity;
      for (const obs of sim.obstacles) {
        const d = Math.hypot(obs.x - bot.x, obs.y - bot.y);
        if (d < nearDist) { nearDist = d; nearest = obs; }
      }
      if (nearest) moveToward(sim, bot, nearest.x, nearest.y, moveSpeed, dt);
      break;
    }
    case 'evade_hazard': {
      // Move away from hazard center
      let haz = null;
      let hazDist = Infinity;
      for (const h of sim.hazards) {
        const d = Math.hypot(bot.x - h.x, bot.y - h.y);
        if (d < hazDist) { hazDist = d; haz = h; }
      }
      if (haz) moveAwayFrom(sim, bot, haz.x, haz.y, moveSpeed, dt);
      break;
    }
    case 'attack':
    default: {
      // If in range and LOS, stop moving and fire. Otherwise move closer.
      const dist = Math.hypot(enemy.x - bot.x, enemy.y - bot.y);
      if (dist > bot.weapon.range * 0.8) {
        moveToward(sim, bot, enemy.x, enemy.y, moveSpeed, dt);
      }
      break;
    }
  }

  // Attempt to fire weapon
  tryFireWeapon(sim, bot, enemy);
}

function updateTimers(bot, dt) {
  if (bot.cooldowns.weapon > 0) bot.cooldowns.weapon -= dt;
  if (bot.cooldowns.module > 0) bot.cooldowns.module -= dt;

  // Sync moduleCooldown for program.js compatibility
  bot.moduleCooldown = Math.max(0, bot.cooldowns.module);

  for (const key in bot.activeModules) {
    bot.activeModules[key] -= dt;
    if (bot.activeModules[key] <= 0) delete bot.activeModules[key];
  }
}

function activateModule(sim, bot, enemy) {
  bot.energy -= bot.module.energyCost;
  bot.cooldowns.module = bot.module.cooldown;
  bot.moduleCooldown = bot.module.cooldown;

  switch (bot.module.id) {
    case 'shield':
      bot.activeModules.shield = bot.module.duration;
      addFloatingText(sim, bot.x, bot.y - 20, 'SCHILD!', '#3d9a7a');
      break;
    case 'turbo':
      bot.activeModules.turbo = bot.module.duration;
      addFloatingText(sim, bot.x, bot.y - 20, 'TURBO!', '#f0b45a');
      break;
    case 'repair':
      bot.activeModules.repair = bot.module.duration;
      addFloatingText(sim, bot.x, bot.y - 20, 'HERSTEL!', '#6eb5ff');
      break;
    case 'emp':
      // EMP affects the enemy
      enemy.activeModules.emp = bot.module.duration;
      enemy.energy = Math.max(0, enemy.energy - 20);
      addFloatingText(sim, enemy.x, enemy.y - 20, 'EMP!', '#d46a6a');
      break;
  }
}

function tryFireWeapon(sim, bot, enemy) {
  if (bot.cooldowns.weapon > 0) return;

  const dist = Math.hypot(enemy.x - bot.x, enemy.y - bot.y);
  if (dist > bot.weapon.range) return;

  // Check Line of Sight
  if (!hasLineOfSight(bot.x, bot.y, enemy.x, enemy.y, sim.obstacles)) return;

  // Check Energy
  if (bot.energy < bot.weapon.energyCost) return;

  // Fire!
  bot.energy -= bot.weapon.energyCost;
  bot.cooldowns.weapon = bot.weapon.cooldown;
  bot.stats.shotsFired++;

  const angle = Math.atan2(enemy.y - bot.y, enemy.x - bot.x);

  if (bot.weapon.kind === 'melee') {
    // Sawblade: Instant hit + knockback
    damageBot(sim, enemy, bot.weapon.damage, bot.name);
    applyKnockback(sim, enemy, angle, 20);
    addParticles(sim, enemy.x, enemy.y, '#f0b45a', 5);
    bot.stats.hitsLanded++;
  } else if (bot.weapon.id === 'railgun') {
    // Railgun: Instant high-damage piercing beam
    sim.beams.push({
      x1: bot.x, y1: bot.y,
      x2: enemy.x, y2: enemy.y,
      color: bot.weapon.color,
      life: 0.3
    });
    damageBot(sim, enemy, bot.weapon.damage, bot.name);
    addParticles(sim, enemy.x, enemy.y, bot.weapon.color, 5);
    sim.screenShake = 3;
    bot.stats.hitsLanded++;
  } else if (bot.weapon.kind === 'rocket') {
    // Rocket: Slow projectile with splash
    sim.projectiles.push({
      x: bot.x, y: bot.y,
      vx: Math.cos(angle) * bot.weapon.projectileSpeed,
      vy: Math.sin(angle) * bot.weapon.projectileSpeed,
      damage: bot.weapon.damage,
      splash: bot.weapon.splashRadius,
      owner: bot.id,
      color: bot.weapon.color,
      life: 3.0
    });
  } else {
    // Plasma: Fast projectile
    sim.projectiles.push({
      x: bot.x, y: bot.y,
      vx: Math.cos(angle) * bot.weapon.projectileSpeed,
      vy: Math.sin(angle) * bot.weapon.projectileSpeed,
      damage: bot.weapon.damage,
      owner: bot.id,
      color: bot.weapon.color,
      life: 2.0
    });
  }
}

function updateProjectiles(sim, dt) {
  for (let i = sim.projectiles.length - 1; i >= 0; i--) {
    const p = sim.projectiles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;

    let hit = false;

    // Check collision with bots
    for (const bot of sim.bots) {
      if (bot.id === p.owner) continue;

      const dist = Math.hypot(bot.x - p.x, bot.y - p.y);
      if (dist < bot.radius + 5) {
        const ownerBot = sim.bots.find(b => b.id === p.owner);
        damageBot(sim, bot, p.damage, ownerBot ? ownerBot.name : '?');
        if (ownerBot) ownerBot.stats.hitsLanded++;

        if (p.splash > 0) {
          addParticles(sim, p.x, p.y, p.color, 10);
          sim.screenShake = 5;
        } else {
          addParticles(sim, p.x, p.y, p.color, 3);
        }
        hit = true;
        break;
      }
    }

    // Check collision with obstacles
    if (!hit) {
      for (const obs of sim.obstacles) {
        if (obs.r !== undefined) {
          if (Math.hypot(p.x - obs.x, p.y - obs.y) < obs.r + 3) { hit = true; break; }
        } else {
          if (p.x >= obs.x && p.x <= obs.x + obs.w && p.y >= obs.y && p.y <= obs.y + obs.h) {
            hit = true; break;
          }
        }
      }
    }

    // Check collision with walls
    if (!hit && (p.x < 0 || p.x > ARENA_SIZE || p.y < 0 || p.y > ARENA_SIZE)) {
      hit = true;
    }

    if (hit || p.life <= 0) {
      sim.projectiles.splice(i, 1);
    }
  }
}

function updateBeams(sim, dt) {
  for (let i = sim.beams.length - 1; i >= 0; i--) {
    sim.beams[i].life -= dt;
    if (sim.beams[i].life <= 0) sim.beams.splice(i, 1);
  }
}

function decayEffects(sim, dt) {
  // Decay particles
  for (let i = sim.particles.length - 1; i >= 0; i--) {
    const p = sim.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) sim.particles.splice(i, 1);
  }

  // Decay floating texts
  for (let i = sim.floatingTexts.length - 1; i >= 0; i--) {
    sim.floatingTexts[i].life -= dt;
    if (sim.floatingTexts[i].life <= 0) sim.floatingTexts.splice(i, 1);
  }

  // Decay screen shake
  if (sim.screenShake > 0) sim.screenShake = Math.max(0, sim.screenShake - dt * 20);
}

function damageBot(sim, bot, amount, sourceName) {
  // Apply Shield reduction (90% absorption when active)
  if (bot.activeModules.shield) {
    amount *= 0.1;
    addFloatingText(sim, bot.x, bot.y - 5, 'Geblokkeerd', '#aaa');
  }

  // Apply Armor reduction (flat)
  const finalDamage = Math.max(0.5, amount - bot.armor);

  bot.hp -= finalDamage;
  if (bot.hp < 0) bot.hp = 0;

  const attacker = sim.bots.find((b) => b.id !== bot.id && b.name === sourceName);
  if (attacker && attacker.stats) {
    attacker.stats.damageDealt += finalDamage;
  }

  const isHazard = sourceName === 'Lava';
  if (!isHazard) {
    addFloatingText(sim, bot.x, bot.y - 10, `-${Math.round(finalDamage)}`, '#d46a6a');
    logBattle(sim, `${sourceName} raakte ${bot.name} voor ${Math.round(finalDamage)} schade.`);
  } else if (!bot._lastHazardLog || sim.time - bot._lastHazardLog >= 0.8) {
    bot._lastHazardLog = sim.time;
    addFloatingText(sim, bot.x, bot.y - 10, `-${Math.max(1, Math.round(finalDamage))}`, '#ff7a33');
    logBattle(sim, `🔥 Lava brandt ${bot.name} (-${Math.max(1, Math.round(finalDamage))} HP).`);
  }
}

function healBot(sim, bot, amount) {
  if (amount <= 0) return;
  const oldHp = bot.hp;
  bot.hp = Math.min(bot.maxHp, bot.hp + amount);
  const healed = bot.hp - oldHp;
  if (healed > 0.5) {
    addFloatingText(sim, bot.x, bot.y - 10, `+${Math.round(healed)}`, '#3d9a7a');
  }
}

function moveToward(sim, bot, tx, ty, speed, dt) {
  const dx = tx - bot.x;
  const dy = ty - bot.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return;

  const vx = (dx / dist) * speed;
  const vy = (dy / dist) * speed;

  let nx = bot.x + vx * dt;
  let ny = bot.y + vy * dt;

  // Clamp to arena bounds
  nx = Math.max(bot.radius, Math.min(ARENA_SIZE - bot.radius, nx));
  ny = Math.max(bot.radius, Math.min(ARENA_SIZE - bot.radius, ny));

  // Resolve obstacle collisions
  for (const obs of sim.obstacles) {
    if (obs.r !== undefined) {
      // Circle obstacle
      const d = Math.hypot(nx - obs.x, ny - obs.y);
      if (d < obs.r + bot.radius) {
        const angle = Math.atan2(ny - obs.y, nx - obs.x);
        nx = obs.x + Math.cos(angle) * (obs.r + bot.radius);
        ny = obs.y + Math.sin(angle) * (obs.r + bot.radius);
      }
    } else {
      // Rect obstacle: push out on smallest penetration axis
      if (nx + bot.radius > obs.x && nx - bot.radius < obs.x + obs.w &&
          ny + bot.radius > obs.y && ny - bot.radius < obs.y + obs.h) {
        const dx1 = (obs.x + obs.w) - (nx - bot.radius); // push right
        const dx2 = (nx + bot.radius) - obs.x;           // push left
        const dy1 = (obs.y + obs.h) - (ny - bot.radius); // push down
        const dy2 = (ny + bot.radius) - obs.y;           // push up

        const minDX = Math.min(dx1, dx2);
        const minDY = Math.min(dy1, dy2);

        if (minDX < minDY) {
          nx += (dx1 < dx2) ? minDX : -minDX;
        } else {
          ny += (dy1 < dy2) ? minDY : -minDY;
        }
      }
    }
  }

  // Final clamp to arena after obstacle resolution
  nx = Math.max(bot.radius, Math.min(ARENA_SIZE - bot.radius, nx));
  ny = Math.max(bot.radius, Math.min(ARENA_SIZE - bot.radius, ny));

  bot.x = nx;
  bot.y = ny;
  bot.angle = Math.atan2(dy, dx);
}

function moveAwayFrom(sim, bot, tx, ty, speed, dt) {
  const dx = bot.x - tx;
  const dy = bot.y - ty;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return;

  // Move in opposite direction from target
  const escapeX = bot.x + (dx / dist) * 100;
  const escapeY = bot.y + (dy / dist) * 100;
  moveToward(sim, bot, escapeX, escapeY, speed, dt);
}

function strafeAround(sim, bot, tx, ty, speed, dt) {
  const dx = tx - bot.x;
  const dy = ty - bot.y;
  const angleToTarget = Math.atan2(dy, dx);

  // Strafe perpendicular to target direction
  const strafeAngle = angleToTarget + Math.PI / 2;
  const targetX = bot.x + Math.cos(strafeAngle) * 50;
  const targetY = bot.y + Math.sin(strafeAngle) * 50;

  moveToward(sim, bot, targetX, targetY, speed, dt);
}

function applyKnockback(sim, bot, angle, force) {
  bot.x += Math.cos(angle) * force;
  bot.y += Math.sin(angle) * force;

  // Clamp to arena bounds
  bot.x = Math.max(bot.radius, Math.min(ARENA_SIZE - bot.radius, bot.x));
  bot.y = Math.max(bot.radius, Math.min(ARENA_SIZE - bot.radius, bot.y));
}

function checkWinCondition(sim) {
  const botA = sim.bots[0];
  const botB = sim.bots[1];

  if (botA.hp <= 0 && botB.hp <= 0) {
    sim.winner = 'draw';
  } else if (botA.hp <= 0) {
    sim.winner = 'B';
  } else if (botB.hp <= 0) {
    sim.winner = 'A';
  } else if (sim.time >= sim.maxTime) {
    // Time out: winner by HP %
    const hpPercentA = botA.hp / botA.maxHp;
    const hpPercentB = botB.hp / botB.maxHp;

    if (Math.abs(hpPercentA - hpPercentB) < 0.01) {
      sim.winner = 'draw';
    } else {
      sim.winner = hpPercentA > hpPercentB ? 'A' : 'B';
    }
  }
}

// --- Visual Helpers (for UI layer to consume) ---

function addParticles(sim, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    sim.particles.push({
      x, y,
      vx: (sim.rng() - 0.5) * 100,
      vy: (sim.rng() - 0.5) * 100,
      life: 0.5 + sim.rng() * 0.5,
      color
    });
  }
}

function addFloatingText(sim, x, y, text, color) {
  sim.floatingTexts.push({ x, y, text, color, life: 1.0 });
}

function logBattle(sim, message) {
  sim.battleLog.push(message);
  if (sim.battleLog.length > 10) sim.battleLog.shift();
}

/**
 * Run a full battle from start to finish synchronously.
 * @param {object} botA
 * @param {object} botB
 * @param {string} arenaId
 * @param {object} opts
 * @returns {object} Final simulation state
 */
export function runFullBattle(botA, botB, arenaId, opts = {}) {
  const sim = createBattle(botA, botB, arenaId, opts);
  const fixedDt = 1 / 60;

  // Safety break to prevent infinite loops
  let steps = 0;
  const maxSteps = (opts.maxTime || 60) * 60 + 100;

  while (!sim.winner && steps < maxSteps) {
    stepBattle(sim, fixedDt);
    steps++;
  }

  return sim;
}
