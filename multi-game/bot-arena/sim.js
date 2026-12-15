// multi-game/bot-arena/sim.js — Bot Arena 3.0 pure deterministic 2D physics, ammo, battery, obstacles & upgrades simulation

import {
  getChassis,
  getWeapon,
  getModule,
  getDrivetrain,
  getShield,
  getSensor,
  getBotMobility,
  DRIVETRAINS,
  SHIELDS,
} from './parts.js';
import { getArena, getTerrainEffectsAt, cloneArenaObstacles, ARENA_SIZE } from './arenas.js';
import { evaluateProgram } from './program.js';

/**
 * Create a seeded pseudo-random number generator (Mulberry32).
 * @param {number} seed
 * @returns {function(): number}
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

function sanitizeSimUpgrades(raw, maxPoints = 8) {
  const keys = ['hp', 'speed', 'damage', 'energy'];
  const out = { hp: 0, speed: 0, damage: 0, energy: 0 };
  if (!raw || typeof raw !== 'object') return out;
  let remaining = maxPoints;
  for (const k of keys) {
    const v = Math.max(0, Math.min(remaining, Math.floor(Number(raw[k]) || 0)));
    out[k] = v;
    remaining -= v;
  }
  return out;
}

/**
 * Check if there is a clear line of sight between two points (ignoring destroyed obstacles).
 */
export function hasLineOfSight(ax, ay, bx, by, obstacles) {
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return true;

  for (const obs of obstacles || []) {
    if (obs.destroyed) continue;
    if (obs.r !== undefined) {
      const l2 = dx * dx + dy * dy;
      let t = ((obs.x - ax) * dx + (obs.y - ay) * dy) / l2;
      t = Math.max(0, Math.min(1, t));
      const projX = ax + t * dx;
      const projY = ay + t * dy;
      if (Math.hypot(obs.x - projX, obs.y - projY) < obs.r) return false;
    } else if (lineIntersectsRect(ax, ay, bx, by, obs)) {
      return false;
    }
  }
  return true;
}

function lineIntersectsRect(x1, y1, x2, y2, rect) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) > 1e-8) {
    let t1 = (rect.x - x1) / dx;
    let t2 = (rect.x + rect.w - x1) / dx;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  } else if (x1 < rect.x || x1 > rect.x + rect.w) {
    return false;
  }

  if (Math.abs(dy) > 1e-8) {
    let t1 = (rect.y - y1) / dy;
    let t2 = (rect.y + rect.h - y1) / dy;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  } else if (y1 < rect.y || y1 > rect.y + rect.h) {
    return false;
  }

  return true;
}

function normalizeAngle(a) {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

const SUPPLY_KINDS = ['ammo_crate', 'battery_cell'];
const UPGRADE_KINDS = ['rapid_fire', 'heavy_armor', 'overdrive', 'vampiric', 'medkit', 'shield_cell'];

/**
 * Initialize a new Bot Arena 3.0 battle simulation.
 */
export function createBattle(
  botConfigA,
  botConfigB,
  arenaId,
  { seed = 1337, maxTime = 60, enablePickups = true } = {}
) {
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
  const upgA = sanitizeSimUpgrades(botConfigA.upgrades);
  const upgB = sanitizeSimUpgrades(botConfigB.upgrades);
  const hpScale = 1.65;

  function buildBotState(id, cfg, chassis, weapon, mod, spawn, upg, fallbackColor, startDir) {
    const drivetrain = getDrivetrain(cfg.drivetrain) || DRIVETRAINS[0];
    const hasExplicitShield = typeof cfg.shield === 'string' && Boolean(getShield(cfg.shield));
    const shieldSpec = hasExplicitShield ? getShield(cfg.shield) : SHIELDS[0];

    const sensors = Array.isArray(cfg.sensors) ? [...cfg.sensors] : undefined;
    const hasRadar = Array.isArray(sensors) && sensors.includes('radar');
    const radarBonus = hasRadar ? (getSensor('radar')?.rangeBonus || 0.15) : 0;

    const maxHp = Math.round(chassis.maxHp * hpScale * (1 + upg.hp * 0.15));
    const maxShieldHp = hasExplicitShield ? (shieldSpec.shieldMax || 0) : (cfg.shield === null ? 0 : (shieldSpec.shieldMax || 0));
    const maxEnergy = Math.round(chassis.energyMax * (1 + upg.energy * 0.2));
    const baseSpeed =
      chassis.speed *
      (drivetrain.speedMult || 1) *
      (1 + (shieldSpec.speedBonus || 0)) *
      (1 + upg.speed * 0.08);
    const totalArmor = Math.max(
      0,
      chassis.armor + (drivetrain.armorBonus || 0) + (shieldSpec.armorBonus || 0)
    );

    const maxAmmo = weapon.maxAmmo === null || weapon.maxAmmo === undefined
      ? null
      : Math.round(weapon.maxAmmo * (1 + upg.energy * 0.25));

    const effWeapon = {
      ...weapon,
      damage: Math.round(weapon.damage * (1 + upg.damage * 0.12)),
      range: Math.round(weapon.range * (1 + radarBonus)),
      ammoCost: weapon.ammoCost ?? (maxAmmo === null ? 0 : 1),
    };

    const mobility = getBotMobility(cfg);
    const turnSpeed = (chassis.turnSpeed || 3.0) * (drivetrain.turnMult || 1);
    const visionRange = hasRadar ? 330 : 225;
    const visionHalfAngle = hasRadar ? 1.95 : 1.05;

    return {
      id,
      name: cfg.name || `Bot ${id}`,
      chassisId: cfg.chassis,
      drivetrain: drivetrain.id,
      drivetrainSpec: drivetrain,
      mobilityExtras: Array.isArray(cfg.mobilityExtras) ? [...cfg.mobilityExtras] : [],
      mobility,
      turnSpeed,
      visionRange,
      visionHalfAngle,
      enemyVisible: false,
      lastKnownEnemy: null,
      lostEnemyTimer: 0,
      searchState: 'patrolling',
      shield: shieldSpec.id,
      shieldSpec,
      sensors,
      accentColor: cfg.accentColor || fallbackColor,
      x: spawn.x,
      y: spawn.y,
      vx: 0,
      vy: 0,
      angle: spawn.angle,
      hp: maxHp,
      maxHp,
      shieldHp: maxShieldHp,
      maxShieldHp,
      lastDamageTime: -99,
      energy: maxEnergy,
      maxEnergy,
      lowBattery: false,
      regenRate: chassis.energyRegen * (1 + upg.energy * 0.15),
      ammo: maxAmmo,
      maxAmmo,
      lastEmptyLog: -99,
      speed: baseSpeed,
      radius: chassis.radius,
      armor: totalArmor,
      weapon: effWeapon,
      module: mod,
      program: cfg.program || [],
      cooldowns: { weapon: 0, module: 0, ram: 0 },
      moduleCooldown: 0,
      activeModules: {},
      tempUpgrades: { rapid_fire: 0, heavy_armor: 0, vampiric: 0 },
      dashCooldown: 0,
      dashTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      burnSource: '',
      empSlowTimer: 0,
      overdriveTimer: 0,
      strafeDir: startDir,
      strafeFlipTimer: 2.2,
      waypointIndex: id === 'A' ? 0 : Math.max(0, (arena.waypoints?.length || 1) - 1),
      distanceTraveled: 0,
      terrainState: { onIce: false, inMud: false, onBoost: false, inLava: false, onEnergy: false },
      hitFlash: 0,
      activeRuleLabel: 'Klaar voor start',
      lastRuleCondition: 'always',
      lastRuleAction: 'attack',
      targetX: ARENA_SIZE - spawn.x,
      targetY: spawn.y,
      stats: {
        damageDealt: 0,
        weaponDamage: 0,
        mineDamage: 0,
        hazardDamageTaken: 0,
        shieldAbsorbed: 0,
        shotsFired: 0,
        hitsLanded: 0,
        pickupsGrabbed: 0,
        cratesGrabbed: 0,
        upgradesGrabbed: 0,
        barricadesBroken: 0,
        ricochets: 0,
        sightTime: 0,
        timesLostEnemy: 0,
        reverseMoves: 0,
        strafeMoves: 0,
        distanceTraveled: 0,
        ruleCounts: {},
      },
    };
  }

  const obstacles = cloneArenaObstacles(arena);
  const supplySpawns = Array.isArray(arena.supplySpawns) && arena.supplySpawns.length
    ? [...arena.supplySpawns]
    : [...(arena.pickupSpawns || [])];

  const sim = {
    time: 0,
    maxTime,
    arenaId,
    arena,
    enablePickups,
    obstacles,
    terrains: [...(arena.terrains || [])],
    hazards: [...(arena.hazards || [])],
    waypoints: [...(arena.waypoints || [])],
    pickupSpawns: [...(arena.pickupSpawns || [])],
    supplySpawns,
    nextPickupTime: 4.0,
    pickupSeq: 0,
    mineSeq: 0,
    rng: createRng(seed),
    projectiles: [],
    mines: [],
    pickups: [],
    beams: [],
    particles: [],
    shockwaves: [],
    flashes: [],
    floatingTexts: [],
    screenShake: 0,
    battleLog: [],
    winner: null,
    bots: [
      buildBotState('A', botConfigA, chassisA, weaponA, moduleA, spawnA, upgA, '#6eb5ff', 1),
      buildBotState('B', botConfigB, chassisB, weaponB, moduleB, spawnB, upgB, '#f0b45a', -1),
    ],
  };

  // Seed initial ammo & battery supply crates at battle start when pickups enabled
  if (enablePickups && supplySpawns.length > 0) {
    spawnPickupAt(sim, 'ammo_crate', supplySpawns[0].x, supplySpawns[0].y, true);
    if (supplySpawns.length > 1) {
      spawnPickupAt(sim, 'battery_cell', supplySpawns[1].x, supplySpawns[1].y, true);
    }
  }

  // Initialize initial vision state immediately based on spawns & obstacles
  updateBotVision(sim, sim.bots[0], sim.bots[1], 0);
  updateBotVision(sim, sim.bots[1], sim.bots[0], 0);

  return sim;
}

function spawnPickupAt(sim, kind, x, y, silent = false) {
  sim.pickupSeq += 1;
  sim.pickups.push({
    id: `pk-${sim.pickupSeq}`,
    kind,
    x,
    y,
    r: 18,
    spawnTime: sim.time,
  });
  if (!silent) {
    const labels = {
      ammo_crate: 'Munitie-kist',
      battery_cell: 'Batterij-cel',
      medkit: 'Medkit',
      overdrive: 'Overdrive',
      shield_cell: 'Schild-Cel',
      rapid_fire: 'Snelvuur-Upgrade',
      heavy_armor: 'Titan-Pantser',
      vampiric: 'Reparatie-Laser',
    };
    logBattle(sim, `📦 ${labels[kind] || kind} verschenen in de arena!`);
  }
}

/**
 * Advance simulation by dt seconds (clamped to 0.05s).
 */
export function stepBattle(sim, dt) {
  if (sim.winner) return;

  const step = Math.min(Math.max(dt, 0), 0.05);
  sim.time += step;

  // 1. Arena terrain & hazard effects
  applyArenaEffects(sim, step);

  // 2. Spawn & collect supply crates / temporary upgrades
  updatePickups(sim, step);

  // 3. Update bot vision cones & line-of-sight detection
  const botA = sim.bots[0];
  const botB = sim.bots[1];
  updateBotVision(sim, botA, botB, step);
  updateBotVision(sim, botB, botA, step);

  // 4. Evaluate bot programs
  const actionA = evaluateProgram(botA, botB, sim, botA.weapon, botA.module);
  const actionB = evaluateProgram(botB, botA, sim, botB.weapon, botB.module);

  recordRuleTelemetry(botA, actionA);
  recordRuleTelemetry(botB, actionB);

  // 4. Execute bot actions
  executeBotAction(sim, botA, botB, actionA, step);
  executeBotAction(sim, botB, botA, actionB, step);

  // 5. Bot-to-bot separation
  separateBots(botA, botB);

  // 6. Update mines, projectiles, beams
  updateMines(sim, step);
  updateProjectiles(sim, step);
  updateBeams(sim, step);

  // 7. Decay visual effects
  decayEffects(sim, step);

  // 8. Check win condition
  checkWinCondition(sim);
}

function checkDirectVision(bot, enemy, obstacles) {
  if (!enemy || enemy.hp <= 0) return false;
  const dx = enemy.x - bot.x;
  const dy = enemy.y - bot.y;
  const dist = Math.hypot(dx, dy);
  const hasRadar = Array.isArray(bot.sensors) && bot.sensors.includes('radar');

  // Close proximity radar ping (even around immediate corner)
  if (hasRadar && dist <= 90) return true;
  // Touching / melee contact always reveals opponent
  if (dist <= bot.radius + enemy.radius + 20) return true;

  if (dist > (bot.visionRange || 225)) return false;

  const angleToEnemy = Math.atan2(dy, dx);
  const angleDiff = Math.abs(normalizeAngle(angleToEnemy - bot.angle));
  if (angleDiff > (bot.visionHalfAngle || 1.05)) return false;

  return hasLineOfSight(bot.x, bot.y, enemy.x, enemy.y, obstacles);
}

function updateBotVision(sim, bot, enemy, dt) {
  const canSee = checkDirectVision(bot, enemy, sim.obstacles);
  if (canSee) {
    bot.enemyVisible = true;
    bot.lastKnownEnemy = { x: enemy.x, y: enemy.y, time: sim.time };
    bot.lostEnemyTimer = 0;
    bot.searchState = 'locked';
    bot.stats.sightTime += dt;
  } else {
    bot.lostEnemyTimer += dt;
    if (bot.enemyVisible && bot.lostEnemyTimer >= 0.85) {
      bot.enemyVisible = false;
      bot.stats.timesLostEnemy += 1;
      bot.searchState = bot.lastKnownEnemy ? 'investigating' : 'patrolling';
    } else if (!bot.enemyVisible) {
      if (bot.lastKnownEnemy && sim.time - bot.lastKnownEnemy.time > 5.5) {
        bot.lastKnownEnemy = null;
      }
      bot.searchState = bot.lastKnownEnemy ? 'investigating' : 'patrolling';
    }
  }
}

function recordRuleTelemetry(bot, res) {
  bot.activeRuleLabel = res.label || res.action;
  bot.lastRuleCondition = res.condition || 'always';
  bot.lastRuleAction = res.action || 'attack';
  const key = `${bot.lastRuleCondition}->${bot.lastRuleAction}`;
  bot.stats.ruleCounts[key] = (bot.stats.ruleCounts[key] || 0) + 1;
}

function applyArenaEffects(sim, dt) {
  for (const bot of sim.bots) {
    const fx = getTerrainEffectsAt(sim.arena, bot.x, bot.y);
    bot.terrainState = fx;

    let lavaDps = fx.inLava ? fx.lavaDps : 0;
    if (!fx.inLava && Array.isArray(sim.hazards)) {
      for (const h of sim.hazards) {
        if (h.kind === 'lava' && Math.hypot(bot.x - h.x, bot.y - h.y) < h.r) {
          lavaDps += h.dps || 20;
        }
      }
    }
    if (lavaDps > 0) {
      const resist = bot.drivetrainSpec?.lavaResist || 0;
      damageBot(sim, bot, lavaDps * (1 - resist) * dt, 'Lava', {
        bypassShield: true,
        isHazard: true,
        bypassArmor: false,
      });
    }

    let energyRate = fx.onEnergy ? fx.energyPerSec : 0;
    let healRate = 0;
    for (const h of sim.hazards || []) {
      if (h.kind === 'energy' && Math.hypot(bot.x - h.x, bot.y - h.y) < h.r) {
        if (energyRate === 0) energyRate = h.energyPerSec || 20;
        healRate += h.healPerSec || 0;
      }
    }
    if (energyRate > 0) {
      bot.energy = Math.min(bot.maxEnergy, bot.energy + energyRate * dt);
      if (bot.maxShieldHp > 0 && bot.shieldHp < bot.maxShieldHp) {
        bot.shieldHp = Math.min(bot.maxShieldHp, bot.shieldHp + 10 * dt);
      }
      if (healRate > 0) healBot(sim, bot, healRate * dt);
    }

    if (fx.onBoost && sim.rng() < dt * 8) {
      addParticles(sim, bot.x, bot.y, '#6eb5ff', 1);
    }
  }
}

function updatePickups(sim, dt) {
  if (!sim.enablePickups) return;

  // Periodic spawn alternating supplies & temporary upgrades (max 4 active)
  if (sim.time >= sim.nextPickupTime && sim.pickups.length < 4) {
    const spawnPool = sim.pickupSeq % 2 === 0 && sim.pickupSpawns.length
      ? sim.pickupSpawns
      : (sim.supplySpawns.length ? sim.supplySpawns : sim.pickupSpawns);

    const occupied = new Set(sim.pickups.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`));
    const open = spawnPool.filter((sp) => !occupied.has(`${Math.round(sp.x)},${Math.round(sp.y)}`));

    if (open.length > 0) {
      const spot = open[sim.pickupSeq % open.length];
      const hasAmmoCrate = sim.pickups.some((p) => p.kind === 'ammo_crate');
      const hasBattery = sim.pickups.some((p) => p.kind === 'battery_cell');

      let kind;
      if (!hasAmmoCrate && sim.pickupSeq % 3 === 0) {
        kind = 'ammo_crate';
      } else if (!hasBattery && sim.pickupSeq % 3 === 1) {
        kind = 'battery_cell';
      } else {
        kind = UPGRADE_KINDS[sim.pickupSeq % UPGRADE_KINDS.length];
      }
      spawnPickupAt(sim, kind, spot.x, spot.y, false);
    }
    sim.nextPickupTime = sim.time + 6.0;
  }

  // Check pickup collection
  for (let i = sim.pickups.length - 1; i >= 0; i--) {
    const pk = sim.pickups[i];
    for (const bot of sim.bots) {
      if (bot.hp <= 0) continue;
      if (Math.hypot(bot.x - pk.x, bot.y - pk.y) <= bot.radius + pk.r) {
        applyPickup(sim, bot, pk);
        sim.pickups.splice(i, 1);
        break;
      }
    }
  }
}

function applyPickup(sim, bot, pk) {
  bot.stats.pickupsGrabbed += 1;
  let color = '#6eb5ff';

  if (pk.kind === 'ammo_crate') {
    bot.stats.cratesGrabbed += 1;
    color = '#f0b45a';
    if (bot.maxAmmo !== null) {
      const refill = Math.max(4, Math.ceil(bot.maxAmmo * 0.65));
      bot.ammo = Math.min(bot.maxAmmo, bot.ammo + refill);
      addFloatingText(sim, bot.x, bot.y - 16, `+${refill} AMMO`, color);
      logBattle(sim, `🔫 ${bot.name} pakt Munitie-kist (+${refill} kogels).`);
    } else {
      // Melee bots still get a small battery boost from supply crates
      bot.energy = Math.min(bot.maxEnergy, bot.energy + 25);
      addFloatingText(sim, bot.x, bot.y - 16, '+25 BATTERIJ', color);
      logBattle(sim, `📦 ${bot.name} benut voorraadkist (+25 batterij).`);
    }
  } else if (pk.kind === 'battery_cell') {
    bot.stats.cratesGrabbed += 1;
    color = '#22d3ee';
    bot.energy = Math.min(bot.maxEnergy, bot.energy + 55);
    bot.lowBattery = bot.energy / bot.maxEnergy < 0.25;
    addFloatingText(sim, bot.x, bot.y - 16, '+55 BATTERIJ', color);
    logBattle(sim, `🔋 ${bot.name} laadt op met Batterij-cel (+55)!`);
  } else if (pk.kind === 'medkit') {
    bot.stats.upgradesGrabbed += 1;
    color = '#3d9a7a';
    healBot(sim, bot, 45);
    addFloatingText(sim, bot.x, bot.y - 16, '+45 HP', color);
    logBattle(sim, `💚 ${bot.name} pakt Medkit (+45 HP).`);
  } else if (pk.kind === 'overdrive') {
    bot.stats.upgradesGrabbed += 1;
    color = '#f0b45a';
    bot.overdriveTimer = 6.0;
    addFloatingText(sim, bot.x, bot.y - 16, 'OVERDRIVE!', color);
    logBattle(sim, `⚡ ${bot.name} pakt Overdrive (+35% snelheid & schade)!`);
  } else if (pk.kind === 'shield_cell') {
    bot.stats.upgradesGrabbed += 1;
    color = '#6eb5ff';
    bot.maxShieldHp = Math.max(bot.maxShieldHp, 50);
    bot.shieldHp = Math.min(bot.maxShieldHp, bot.shieldHp + 50);
    bot.energy = Math.min(bot.maxEnergy, bot.energy + 35);
    addFloatingText(sim, bot.x, bot.y - 16, '+50 SCHILD', color);
    logBattle(sim, `🛡️ ${bot.name} pakt Schild-Cel (+50 schild).`);
  } else if (pk.kind === 'rapid_fire') {
    bot.stats.upgradesGrabbed += 1;
    color = '#ff7b29';
    bot.tempUpgrades.rapid_fire = 6.0;
    addFloatingText(sim, bot.x, bot.y - 16, '🔥 SNELVUUR!', color);
    logBattle(sim, `🔥 ${bot.name} pakt Snelvuur-upgrade (2x vuursnelheid)!`);
  } else if (pk.kind === 'heavy_armor') {
    bot.stats.upgradesGrabbed += 1;
    color = '#38bdf8';
    bot.tempUpgrades.heavy_armor = 6.0;
    addFloatingText(sim, bot.x, bot.y - 16, '🛡️ TITAN!', color);
    logBattle(sim, `🛡️ ${bot.name} activeert Titan-Pantser (+10 pantser, -40% schade)!`);
  } else if (pk.kind === 'vampiric') {
    bot.stats.upgradesGrabbed += 1;
    color = '#f43f5e';
    bot.tempUpgrades.vampiric = 6.0;
    addFloatingText(sim, bot.x, bot.y - 16, '🩸 VAMPIRIC!', color);
    logBattle(sim, `🩸 ${bot.name} pakt Reparatie-Laser (40% lifesteal)!`);
  }

  addParticles(sim, pk.x, pk.y, color, 12);
  sim.shockwaves.push({ x: pk.x, y: pk.y, r: 4, maxR: 42, color, life: 0.3, maxLife: 0.3 });
}

function updateTimers(sim, bot, dt) {
  if (bot.cooldowns.weapon > 0) bot.cooldowns.weapon = Math.max(0, bot.cooldowns.weapon - dt);
  if (bot.cooldowns.module > 0) bot.cooldowns.module = Math.max(0, bot.cooldowns.module - dt);
  if (bot.cooldowns.ram > 0) bot.cooldowns.ram = Math.max(0, bot.cooldowns.ram - dt);
  bot.moduleCooldown = bot.cooldowns.module;

  if (bot.dashCooldown > 0) bot.dashCooldown = Math.max(0, bot.dashCooldown - dt);
  if (bot.dashTimer > 0) bot.dashTimer = Math.max(0, bot.dashTimer - dt);
  if (bot.empSlowTimer > 0) bot.empSlowTimer = Math.max(0, bot.empSlowTimer - dt);
  if (bot.overdriveTimer > 0) bot.overdriveTimer = Math.max(0, bot.overdriveTimer - dt);

  for (const k of ['rapid_fire', 'heavy_armor', 'vampiric']) {
    if (bot.tempUpgrades[k] > 0) {
      bot.tempUpgrades[k] = Math.max(0, bot.tempUpgrades[k] - dt);
    }
  }

  bot.strafeFlipTimer -= dt;
  if (bot.strafeFlipTimer <= 0) {
    bot.strafeDir *= -1;
    bot.strafeFlipTimer = 2.0 + sim.rng() * 1.6;
  }

  for (const key of Object.keys(bot.activeModules)) {
    bot.activeModules[key] -= dt;
    if (bot.activeModules[key] <= 0) {
      delete bot.activeModules[key];
    }
  }

  if (bot.burnTimer > 0) {
    bot.burnTimer = Math.max(0, bot.burnTimer - dt);
    damageBot(sim, bot, (bot.burnDps || 8) * dt, bot.burnSource || 'Vlam', {
      isDot: true,
      bypassArmor: true,
      damageType: 'weapon',
    });
    if (sim.rng() < dt * 10) addParticles(sim, bot.x, bot.y, '#ff7b29', 1);
  }

  if (
    bot.shieldSpec?.shieldRegen &&
    bot.maxShieldHp > 0 &&
    bot.shieldHp < bot.maxShieldHp &&
    sim.time - bot.lastDamageTime >= (bot.shieldSpec.regenDelay || 3.0)
  ) {
    bot.shieldHp = Math.min(bot.maxShieldHp, bot.shieldHp + bot.shieldSpec.shieldRegen * dt);
  }

  if (bot.shieldSpec?.hpRegen && bot.hp > 0 && bot.hp < bot.maxHp) {
    healBot(sim, bot, bot.shieldSpec.hpRegen * dt, { silent: true });
  }
}

function getEffectiveSpeed(bot) {
  let spd = bot.speed;
  if (bot.activeModules.turbo) spd *= bot.module.power || 1.8;
  if (bot.activeModules.emp) spd *= 0.5;
  if (bot.empSlowTimer > 0) spd *= 0.6;
  if (bot.overdriveTimer > 0) spd *= 1.35;
  if (bot.energy < bot.maxEnergy * 0.1) spd *= 0.65; // Low-battery power-saving mode

  const fx = bot.terrainState || {};
  if (fx.inMud) {
    const mudResist = bot.drivetrainSpec?.mudResist || 0;
    spd *= 1 - 0.48 * (1 - mudResist);
  }
  if (fx.onBoost) spd *= 1.45;
  return spd;
}

function executeBotAction(sim, bot, enemy, actionResult, dt) {
  updateTimers(sim, bot, dt);

  // Real battery balance: trickle dynamo regen minus sensor power draw
  const sensorCount = Array.isArray(bot.sensors) ? bot.sensors.length : 0;
  const trickle = (bot.regenRate || 0) * 0.38;
  const sensorDrain = sensorCount * 0.25;
  bot.energy = Math.max(0, Math.min(bot.maxEnergy, bot.energy + (trickle - sensorDrain) * dt));
  bot.lowBattery = bot.energy / bot.maxEnergy < 0.25;

  if (bot.activeModules.repair) {
    healBot(sim, bot, (bot.module.power || 8) * dt);
  }

  const action = actionResult.action;
  const distToEnemy = Math.hypot(enemy.x - bot.x, enemy.y - bot.y);
  const angleToEnemy = Math.atan2(enemy.y - bot.y, enemy.x - bot.x);
  const hasLos = hasLineOfSight(bot.x, bot.y, enemy.x, enemy.y, sim.obstacles);
  const effSpeed = getEffectiveSpeed(bot);

  if (action === 'use_module') {
    if (
      bot.energy >= bot.maxEnergy * 0.1 &&
      bot.cooldowns.module <= 0 &&
      bot.energy >= bot.module.energyCost
    ) {
      activateModule(sim, bot, enemy);
    }
    steerOrbitWeave(sim, bot, enemy, effSpeed, distToEnemy, angleToEnemy, dt);
    tryAttack(sim, bot, enemy, distToEnemy, hasLos);
    return;
  }

  if (action === 'drop_mine') {
    if (
      bot.module.id === 'mine' &&
      bot.energy >= bot.maxEnergy * 0.1 &&
      bot.cooldowns.module <= 0 &&
      bot.energy >= bot.module.energyCost
    ) {
      dropMine(sim, bot);
    }
    steerAwayWithWeave(sim, bot, enemy, effSpeed, angleToEnemy, dt);
    tryAttack(sim, bot, enemy, distToEnemy, hasLos);
    return;
  }

  if (action === 'dodge_dash') {
    if (bot.drivetrainSpec?.canDash && bot.dashCooldown <= 0 && bot.energy >= 10) {
      bot.energy = Math.max(0, bot.energy - 10);
      performJumpDash(sim, bot, enemy, angleToEnemy);
    } else {
      const dodgeAngle = angleToEnemy + bot.strafeDir * (Math.PI / 2);
      moveWithMomentum(
        sim,
        bot,
        bot.x + Math.cos(dodgeAngle) * 120,
        bot.y + Math.sin(dodgeAngle) * 120,
        effSpeed * 1.15,
        dt,
        angleToEnemy
      );
    }
    tryAttack(sim, bot, enemy, distToEnemy, hasLos);
    return;
  }

  if (action === 'seek_ammo') {
    const crate = findNearestPickupByKinds(sim, bot, ['ammo_crate']);
    if (crate) moveWithMomentum(sim, bot, crate.x, crate.y, effSpeed, dt, angleToEnemy);
    else steerPatrol(sim, bot, effSpeed, dt, angleToEnemy);
    tryAttack(sim, bot, enemy, distToEnemy, hasLos);
    return;
  }

  if (action === 'seek_battery') {
    const cell = findNearestPickupByKinds(sim, bot, ['battery_cell']);
    const pad = findNearestEnergyPad(sim, bot);
    const target = pickCloser(bot, cell, pad);
    if (target) moveWithMomentum(sim, bot, target.x, target.y, effSpeed, dt, angleToEnemy);
    else steerPatrol(sim, bot, effSpeed, dt, angleToEnemy);
    tryAttack(sim, bot, enemy, distToEnemy, hasLos);
    return;
  }

  if (action === 'seek_upgrade') {
    const pod = findNearestPickupByKinds(sim, bot, UPGRADE_KINDS);
    if (pod) moveWithMomentum(sim, bot, pod.x, pod.y, effSpeed, dt, angleToEnemy);
    else steerPatrol(sim, bot, effSpeed, dt, angleToEnemy);
    tryAttack(sim, bot, enemy, distToEnemy, hasLos);
    return;
  }

  if (action === 'grab_pickup') {
    const pk = findNearestPickupByKinds(sim, bot, null);
    if (pk) moveWithMomentum(sim, bot, pk.x, pk.y, effSpeed, dt, angleToEnemy);
    else steerPatrol(sim, bot, effSpeed, dt, angleToEnemy);
    tryAttack(sim, bot, enemy, distToEnemy, hasLos);
    return;
  }

  if (action === 'peek_cover') {
    // Duck behind nearest obstacle while weapon cools down or HP is low; peek out sideways to fire when ready!
    const readyToShoot =
      bot.cooldowns.weapon <= 0.15 &&
      bot.energy >= bot.weapon.energyCost &&
      (bot.maxAmmo === null || bot.ammo > 0);
    if (readyToShoot && !hasLos) {
      const peekAngle = angleToEnemy + bot.strafeDir * (Math.PI / 2);
      moveWithMomentum(
        sim,
        bot,
        bot.x + Math.cos(peekAngle) * 110,
        bot.y + Math.sin(peekAngle) * 110,
        effSpeed,
        dt,
        angleToEnemy
      );
    } else if (!readyToShoot) {
      const cover = findCoverSpot(sim, bot, enemy);
      if (cover) moveWithMomentum(sim, bot, cover.x, cover.y, effSpeed, dt, angleToEnemy);
      else steerAwayWithWeave(sim, bot, enemy, effSpeed, angleToEnemy, dt);
    } else {
      steerOrbitWeave(sim, bot, enemy, effSpeed * 0.85, distToEnemy, angleToEnemy, dt);
    }
    tryAttack(sim, bot, enemy, distToEnemy, hasLos);
    return;
  }

  if (action === 'ram_melee') {
    // Emergency ram charge — deals melee impact damage even at 0 ammo!
    moveWithMomentum(sim, bot, enemy.x, enemy.y, effSpeed * 1.12, dt, angleToEnemy);
    const newDist = Math.hypot(enemy.x - bot.x, enemy.y - bot.y);
    if (newDist <= bot.radius + enemy.radius + 10 && bot.cooldowns.ram <= 0) {
      bot.cooldowns.ram = 0.9;
      const ramDmg = 12 + bot.armor * 0.8;
      damageBot(sim, enemy, ramDmg, bot.name, { isMelee: true, attacker: bot, damageType: 'weapon' });
      applyKnockback(sim, enemy, angleToEnemy, 18);
      addParticles(sim, (bot.x + enemy.x) / 2, (bot.y + enemy.y) / 2, '#f0b45a', 10);
      addFloatingText(sim, enemy.x, enemy.y - 16, 'RAM!', '#f0b45a');
      logBattle(sim, `💥 ${bot.name} ramt ${enemy.name}!`);
    }
    return;
  }

  if (action === 'search_sweep') {
    steerSearch(sim, bot, enemy, effSpeed, dt, angleToEnemy);
    tryAttack(sim, bot, enemy, distToEnemy, hasLos);
    return;
  }

  if (action === 'ambush_hide') {
    const refPos = bot.enemyVisible ? enemy : (bot.lastKnownEnemy || { x: ARENA_SIZE / 2, y: ARENA_SIZE / 2 });
    const cover = findCoverSpot(sim, bot, refPos);
    if (cover && Math.hypot(cover.x - bot.x, cover.y - bot.y) > 22) {
      moveWithMomentum(sim, bot, cover.x, cover.y, effSpeed, dt);
    } else {
      // Wait quietly facing toward lastKnownEnemy or center
      const watchAngle = Math.atan2(refPos.y - bot.y, refPos.x - bot.x);
      const diff = normalizeAngle(watchAngle - bot.angle);
      bot.angle = normalizeAngle(bot.angle + Math.sign(diff) * Math.min(Math.abs(diff), (bot.turnSpeed || 3) * 1.4 * dt));
    }
    tryAttack(sim, bot, enemy, distToEnemy, hasLos);
    return;
  }

  if (action === 'patrol') {
    steerPatrol(sim, bot, effSpeed, dt);
    tryAttack(sim, bot, enemy, distToEnemy, hasLos);
    return;
  }

  if (action === 'evade_hazard') {
    const danger = findNearestDanger(sim, bot);
    if (danger) {
      const away = Math.atan2(bot.y - danger.y, bot.x - danger.x);
      moveWithMomentum(
        sim,
        bot,
        bot.x + Math.cos(away) * 140,
        bot.y + Math.sin(away) * 140,
        effSpeed * 1.05,
        dt
      );
    } else {
      steerPatrol(sim, bot, effSpeed, dt);
    }
    tryAttack(sim, bot, enemy, distToEnemy, hasLos);
    return;
  }

  if (action === 'take_cover') {
    const refPos = bot.enemyVisible ? enemy : (bot.lastKnownEnemy || enemy);
    const cover = findCoverSpot(sim, bot, refPos);
    if (cover) moveWithMomentum(sim, bot, cover.x, cover.y, effSpeed, dt);
    else steerAwayWithWeave(sim, bot, enemy, effSpeed, angleToEnemy, dt);
    tryAttack(sim, bot, enemy, distToEnemy, hasLos);
    return;
  }

  if (action === 'kite') {
    steerAwayWithWeave(sim, bot, enemy, effSpeed, angleToEnemy, dt);
    tryAttack(sim, bot, enemy, distToEnemy, hasLos);
    return;
  }

  if (action === 'strafe') {
    const strafeAngle = angleToEnemy + bot.strafeDir * (Math.PI / 2);
    if (bot.mobility?.canStrafe && bot.enemyVisible) {
      moveWithMomentum(
        sim,
        bot,
        bot.x + Math.cos(strafeAngle) * 110,
        bot.y + Math.sin(strafeAngle) * 110,
        effSpeed,
        dt,
        angleToEnemy,
        { strafe: true }
      );
    } else if (!bot.enemyVisible) {
      steerSearch(sim, bot, enemy, effSpeed, dt, angleToEnemy);
    } else {
      // Without strafe upgrade: drive a wide forward flanking curve instead of sidestepping!
      moveWithMomentum(
        sim,
        bot,
        bot.x + Math.cos(strafeAngle) * 130,
        bot.y + Math.sin(strafeAngle) * 130,
        effSpeed,
        dt
      );
    }
    tryAttack(sim, bot, enemy, distToEnemy, hasLos);
    return;
  }

  if (action === 'rush') {
    if (!bot.enemyVisible && distToEnemy > bot.radius + enemy.radius + 30) {
      steerSearch(sim, bot, enemy, effSpeed, dt, angleToEnemy);
    } else if (!hasLos) {
      const flank = angleToEnemy + bot.strafeDir * 0.9;
      moveWithMomentum(
        sim,
        bot,
        bot.x + Math.cos(flank) * 110,
        bot.y + Math.sin(flank) * 110,
        effSpeed,
        dt
      );
    } else {
      const weave = Math.sin(sim.time * 2.4 + (bot.id === 'A' ? 0 : 1.7)) * 0.14;
      const rushAngle = angleToEnemy + weave;
      moveWithMomentum(
        sim,
        bot,
        bot.x + Math.cos(rushAngle) * Math.max(40, distToEnemy),
        bot.y + Math.sin(rushAngle) * Math.max(40, distToEnemy),
        effSpeed,
        dt
      );
    }
    tryAttack(sim, bot, enemy, distToEnemy, hasLos);
    return;
  }

  // Default: 'attack' or 'roam_attack' — search if enemy lost, else attack-maneuver respecting steering upgrades!
  if (!bot.enemyVisible && distToEnemy > bot.radius + enemy.radius + 30) {
    steerSearch(sim, bot, enemy, effSpeed, dt, angleToEnemy);
  } else {
    steerOrbitWeave(sim, bot, enemy, effSpeed, distToEnemy, angleToEnemy, dt);
  }
  tryAttack(sim, bot, enemy, distToEnemy, hasLos);
}

function steerSearch(sim, bot, enemy, speed, dt) {
  // 1. Investigate lastKnownEnemy first
  if (bot.lastKnownEnemy) {
    const d = Math.hypot(bot.lastKnownEnemy.x - bot.x, bot.lastKnownEnemy.y - bot.y);
    if (d > 38) {
      bot.searchState = 'investigating';
      moveWithMomentum(sim, bot, bot.lastKnownEnemy.x, bot.lastKnownEnemy.y, speed, dt);
      return;
    }
    // Reached lastKnownEnemy and enemy is gone! Clear it and sweep waypoints
    bot.lastKnownEnemy = null;
  }
  // 2. Actively patrol arena corridors & waypoints to re-acquire opponent
  bot.searchState = 'patrolling';
  steerPatrol(sim, bot, speed, dt);
}

function steerOrbitWeave(sim, bot, enemy, speed, distToEnemy, angleToEnemy, dt) {
  const idealRange =
    bot.weapon.kind === 'melee'
      ? Math.max(24, bot.radius + enemy.radius)
      : bot.weapon.kind === 'flame'
        ? bot.weapon.range * 0.72
        : bot.weapon.range * 0.78;

  const hasLos = hasLineOfSight(bot.x, bot.y, enemy.x, enemy.y, sim.obstacles);

  if (!hasLos) {
    const moveAngle = angleToEnemy + bot.strafeDir * 0.95;
    moveWithMomentum(sim, bot, bot.x + Math.cos(moveAngle) * 120, bot.y + Math.sin(moveAngle) * 120, speed, dt);
    return;
  }

  if (distToEnemy > idealRange + 28) {
    // Close in along a curved forward approach
    const moveAngle = angleToEnemy + bot.strafeDir * 0.32;
    moveWithMomentum(sim, bot, bot.x + Math.cos(moveAngle) * 120, bot.y + Math.sin(moveAngle) * 120, speed, dt);
    return;
  }

  if (distToEnemy < idealRange * 0.55 && bot.weapon.kind !== 'melee') {
    if (bot.mobility?.canReverse) {
      // Back up smoothly while keeping gun trained on enemy
      const backAngle = angleToEnemy + Math.PI;
      moveWithMomentum(sim, bot, bot.x + Math.cos(backAngle) * 100, bot.y + Math.sin(backAngle) * 100, speed, dt, angleToEnemy, { reverse: true });
    } else {
      // No reverse gear: turn & sweep forward around enemy flank
      const sweep = angleToEnemy + bot.strafeDir * 1.9;
      moveWithMomentum(sim, bot, bot.x + Math.cos(sweep) * 120, bot.y + Math.sin(sweep) * 120, speed, dt);
    }
    return;
  }

  if (bot.mobility?.canStrafe) {
    // Purchased Strafe / Hover: circle-strafe smoothly while keeping aim locked!
    const moveAngle = angleToEnemy + bot.strafeDir * (Math.PI / 2);
    moveWithMomentum(sim, bot, bot.x + Math.cos(moveAngle) * 120, bot.y + Math.sin(moveAngle) * 120, speed, dt, angleToEnemy, { strafe: true });
  } else {
    // Forward-only tank steering: drive wide sweeping arcs toward/past enemy so bot genuinely turns & passes!
    const sweepOffset = Math.sin(sim.time * 1.4 + (bot.id === 'A' ? 0 : 2.1)) * 0.42;
    const moveAngle = angleToEnemy + sweepOffset;
    moveWithMomentum(sim, bot, bot.x + Math.cos(moveAngle) * 130, bot.y + Math.sin(moveAngle) * 130, speed * 0.85, dt);
  }
}

function steerAwayWithWeave(sim, bot, enemy, speed, angleToEnemy, dt) {
  const away = angleToEnemy + Math.PI;
  const margin = 75;
  const nearEdge =
    bot.x < margin || bot.x > ARENA_SIZE - margin || bot.y < margin || bot.y > ARENA_SIZE - margin;

  let tx;
  let ty;
  if (nearEdge) {
    const toCenter = Math.atan2(ARENA_SIZE / 2 - bot.y, ARENA_SIZE / 2 - bot.x);
    const blend = away + normalizeAngle(toCenter - away) * 0.6 + bot.strafeDir * 0.5;
    tx = bot.x + Math.cos(blend) * 120;
    ty = bot.y + Math.sin(blend) * 120;
  } else {
    const curve = away + bot.strafeDir * 0.35;
    tx = bot.x + Math.cos(curve) * 120;
    ty = bot.y + Math.sin(curve) * 120;
  }

  if (bot.mobility?.canReverse && bot.enemyVisible) {
    // Reverse gear / Treads / Hover: back away while keeping gun pointed at opponent!
    moveWithMomentum(sim, bot, tx, ty, speed, dt, angleToEnemy, { reverse: true });
  } else {
    // No reverse gear: must physically turn around and drive forward away!
    moveWithMomentum(sim, bot, tx, ty, speed, dt);
  }
}

function steerPatrol(sim, bot, speed, dt) {
  const wps = sim.waypoints;
  if (!wps || wps.length === 0) {
    moveWithMomentum(sim, bot, ARENA_SIZE / 2, ARENA_SIZE / 2, speed, dt);
    return;
  }
  const wp = wps[bot.waypointIndex % wps.length];
  if (Math.hypot(wp.x - bot.x, wp.y - bot.y) < 38) {
    bot.waypointIndex = (bot.waypointIndex + 1) % wps.length;
  }
  const target = wps[bot.waypointIndex % wps.length];
  moveWithMomentum(sim, bot, target.x, target.y, speed, dt);
}

function findNearestPickupByKinds(sim, bot, kinds) {
  let best = null;
  let bestD = Infinity;
  for (const pk of sim.pickups || []) {
    if (kinds && !kinds.includes(pk.kind)) continue;
    const d = Math.hypot(pk.x - bot.x, pk.y - bot.y);
    if (d < bestD) {
      bestD = d;
      best = pk;
    }
  }
  return best;
}

function findNearestEnergyPad(sim, bot) {
  let best = null;
  let bestD = Infinity;
  for (const t of sim.terrains || []) {
    if (t.kind !== 'energy') continue;
    const cx = t.shape === 'rect' ? t.x + t.w / 2 : t.x;
    const cy = t.shape === 'rect' ? t.y + t.h / 2 : t.y;
    const d = Math.hypot(cx - bot.x, cy - bot.y);
    if (d < bestD) {
      bestD = d;
      best = { x: cx, y: cy };
    }
  }
  return best;
}

function pickCloser(bot, a, b) {
  if (!a) return b;
  if (!b) return a;
  return Math.hypot(a.x - bot.x, a.y - bot.y) <= Math.hypot(b.x - bot.x, b.y - bot.y) ? a : b;
}

function findNearestDanger(sim, bot) {
  let best = null;
  let bestD = Infinity;
  for (const t of sim.terrains || []) {
    if (t.kind === 'lava' || (t.kind === 'mud' && (bot.drivetrainSpec?.mudResist || 0) < 0.7)) {
      const cx = t.shape === 'rect' ? t.x + t.w / 2 : t.x;
      const cy = t.shape === 'rect' ? t.y + t.h / 2 : t.y;
      const d = Math.hypot(bot.x - cx, bot.y - cy);
      if (d < bestD) {
        bestD = d;
        best = { x: cx, y: cy };
      }
    }
  }
  if (!best) {
    for (const h of sim.hazards || []) {
      if (h.kind === 'lava') {
        const d = Math.hypot(bot.x - h.x, bot.y - h.y);
        if (d < bestD) {
          bestD = d;
          best = { x: h.x, y: h.y };
        }
      }
    }
  }
  return best;
}

function findCoverSpot(sim, bot, enemy) {
  let best = null;
  let bestDist = Infinity;
  for (const obs of sim.obstacles || []) {
    if (obs.destroyed) continue;
    const cx = obs.r !== undefined ? obs.x : obs.x + obs.w / 2;
    const cy = obs.r !== undefined ? obs.y : obs.y + obs.h / 2;
    const offset = (obs.r !== undefined ? obs.r : Math.max(obs.w, obs.h) / 2) + bot.radius + 16;
    const awayFromEnemy = Math.atan2(cy - enemy.y, cx - enemy.x);
    const sx = Math.max(bot.radius + 10, Math.min(ARENA_SIZE - bot.radius - 10, cx + Math.cos(awayFromEnemy) * offset));
    const sy = Math.max(bot.radius + 10, Math.min(ARENA_SIZE - bot.radius - 10, cy + Math.sin(awayFromEnemy) * offset));
    const d = Math.hypot(sx - bot.x, sy - bot.y);
    if (d < bestDist) {
      bestDist = d;
      best = { x: sx, y: sy };
    }
  }
  return best;
}

function avoidObstacleHeading(sim, bot, desiredHeading) {
  const feeler = bot.radius + 30;
  const cx = bot.x + Math.cos(desiredHeading) * feeler;
  const cy = bot.y + Math.sin(desiredHeading) * feeler;
  if (!findHitObstacle(cx, cy, sim.obstacles)) return desiredHeading;

  // Try steering left or right around obstacle
  const leftH = desiredHeading - 0.85;
  const rightH = desiredHeading + 0.85;
  const lx = bot.x + Math.cos(leftH) * feeler;
  const ly = bot.y + Math.sin(leftH) * feeler;
  const rx = bot.x + Math.cos(rightH) * feeler;
  const ry = bot.y + Math.sin(rightH) * feeler;
  const leftBlocked = Boolean(findHitObstacle(lx, ly, sim.obstacles));
  const rightBlocked = Boolean(findHitObstacle(rx, ry, sim.obstacles));
  if (!leftBlocked && rightBlocked) return leftH;
  if (!rightBlocked && leftBlocked) return rightH;
  return desiredHeading + bot.strafeDir * 1.1;
}

function moveWithMomentum(sim, bot, tx, ty, speed, dt, aimAngle, opts = {}) {
  bot.targetX = tx;
  bot.targetY = ty;
  const dx = tx - bot.x;
  const dy = ty - bot.y;
  const dist = Math.hypot(dx, dy);

  const canReverse = Boolean(bot.mobility?.canReverse);
  const canStrafe = Boolean(bot.mobility?.canStrafe);
  const maxTurn = (bot.turnSpeed || 3.5) * 1.65 * dt;

  let desiredVx = 0;
  let desiredVy = 0;

  if (opts.strafe && canStrafe && aimAngle !== undefined) {
    // Purchased Strafe / Hover: aim at enemy while sliding laterally
    const diff = normalizeAngle(aimAngle - bot.angle);
    bot.angle = normalizeAngle(bot.angle + Math.sign(diff) * Math.min(Math.abs(diff), maxTurn * 1.25));
    if (dist > 1) {
      const h = avoidObstacleHeading(sim, bot, Math.atan2(dy, dx));
      desiredVx = Math.cos(h) * speed;
      desiredVy = Math.sin(h) * speed;
      bot.stats.strafeMoves += 1;
    }
  } else if (opts.reverse && canReverse && aimAngle !== undefined) {
    // Purchased Reverse / Treads / Hover: keep gun on enemy while reversing along -bot.angle
    const diff = normalizeAngle(aimAngle - bot.angle);
    bot.angle = normalizeAngle(bot.angle + Math.sign(diff) * Math.min(Math.abs(diff), maxTurn * 1.15));
    const revSpeed = speed * 0.82;
    desiredVx = -Math.cos(bot.angle) * revSpeed;
    desiredVy = -Math.sin(bot.angle) * revSpeed;
    bot.stats.reverseMoves += 1;
  } else if (dist > 1) {
    // Default realistic tank/car steering: ONLY turn nose & drive FORWARD along bot.angle!
    const rawHeading = Math.atan2(dy, dx);
    const steerHeading = avoidObstacleHeading(sim, bot, rawHeading);
    const diff = normalizeAngle(steerHeading - bot.angle);
    bot.angle = normalizeAngle(bot.angle + Math.sign(diff) * Math.min(Math.abs(diff), maxTurn));

    // Throttle down smoothly during sharp turns so bots carve realistic curves
    const alignment = Math.cos(diff);
    const forwardThrottle = Math.max(0.32, alignment);
    desiredVx = Math.cos(bot.angle) * speed * forwardThrottle;
    desiredVy = Math.sin(bot.angle) * speed * forwardThrottle;
  }

  const onIce = Boolean(bot.terrainState?.onIce);
  const iceGrip = bot.drivetrainSpec?.iceGrip ?? 0.5;
  const accelRate = onIce ? 1.6 + iceGrip * 4.2 : 14.0;
  const blend = Math.min(1, accelRate * dt);

  bot.vx += (desiredVx - bot.vx) * blend;
  bot.vy += (desiredVy - bot.vy) * blend;

  const prevX = bot.x;
  const prevY = bot.y;
  let nx = bot.x + bot.vx * dt;
  let ny = bot.y + bot.vy * dt;

  let hitWall = false;
  if (nx < bot.radius) { nx = bot.radius; bot.vx = Math.abs(bot.vx) * 0.4; hitWall = true; }
  if (nx > ARENA_SIZE - bot.radius) { nx = ARENA_SIZE - bot.radius; bot.vx = -Math.abs(bot.vx) * 0.4; hitWall = true; }
  if (ny < bot.radius) { ny = bot.radius; bot.vy = Math.abs(bot.vy) * 0.4; hitWall = true; }
  if (ny > ARENA_SIZE - bot.radius) { ny = ARENA_SIZE - bot.radius; bot.vy = -Math.abs(bot.vy) * 0.4; hitWall = true; }
  if (hitWall) bot.strafeDir *= -1;

  for (const obs of sim.obstacles) {
    if (obs.destroyed) continue;
    if (obs.r !== undefined) {
      const d = Math.hypot(nx - obs.x, ny - obs.y);
      if (d < obs.r + bot.radius) {
        const angle = d > 0.001 ? Math.atan2(ny - obs.y, nx - obs.x) : 0;
        nx = obs.x + Math.cos(angle) * (obs.r + bot.radius);
        ny = obs.y + Math.sin(angle) * (obs.r + bot.radius);
      }
    } else if (
      nx + bot.radius > obs.x &&
      nx - bot.radius < obs.x + obs.w &&
      ny + bot.radius > obs.y &&
      ny - bot.radius < obs.y + obs.h
    ) {
      const dx1 = obs.x + obs.w - (nx - bot.radius);
      const dx2 = nx + bot.radius - obs.x;
      const dy1 = obs.y + obs.h - (ny - bot.radius);
      const dy2 = ny + bot.radius - obs.y;
      const minDX = Math.min(dx1, dx2);
      const minDY = Math.min(dy1, dy2);
      if (minDX < minDY) nx += dx1 < dx2 ? minDX : -minDX;
      else ny += dy1 < dy2 ? minDY : -minDY;
    }
  }

  nx = Math.max(bot.radius, Math.min(ARENA_SIZE - bot.radius, nx));
  ny = Math.max(bot.radius, Math.min(ARENA_SIZE - bot.radius, ny));

  const moved = Math.hypot(nx - prevX, ny - prevY);
  bot.distanceTraveled += moved;
  bot.stats.distanceTraveled += moved;
  bot.x = nx;
  bot.y = ny;

  if (moved > 0.05) {
    const moveDrain = (bot.drivetrain === 'hover' ? 2.2 : 1.5) * dt;
    bot.energy = Math.max(0, bot.energy - moveDrain);
    bot.lowBattery = bot.energy / bot.maxEnergy < 0.25;
  }
}

function separateBots(botA, botB) {
  const dx = botB.x - botA.x;
  const dy = botB.y - botA.y;
  const dist = Math.hypot(dx, dy);
  const minDist = botA.radius + botB.radius + 2;
  if (dist > 0.01 && dist < minDist) {
    const overlap = (minDist - dist) / 2;
    const nx = dx / dist;
    const ny = dy / dist;
    botA.x = Math.max(botA.radius, Math.min(ARENA_SIZE - botA.radius, botA.x - nx * overlap));
    botA.y = Math.max(botA.radius, Math.min(ARENA_SIZE - botA.radius, botA.y - ny * overlap));
    botB.x = Math.max(botB.radius, Math.min(ARENA_SIZE - botB.radius, botB.x + nx * overlap));
    botB.y = Math.max(botB.radius, Math.min(ARENA_SIZE - botB.radius, botB.y + ny * overlap));
  }
}

function performJumpDash(sim, bot, enemy, angleToEnemy) {
  const dist = bot.drivetrainSpec.dashDistance || 115;
  const dashAngle = angleToEnemy + bot.strafeDir * (Math.PI / 2);
  bot.dashCooldown = bot.drivetrainSpec.dashCooldown || 4.5;
  bot.dashTimer = 0.25;

  const prevX = bot.x;
  const prevY = bot.y;
  let nx = Math.max(bot.radius, Math.min(ARENA_SIZE - bot.radius, bot.x + Math.cos(dashAngle) * dist));
  let ny = Math.max(bot.radius, Math.min(ARENA_SIZE - bot.radius, bot.y + Math.sin(dashAngle) * dist));

  for (const obs of sim.obstacles) {
    if (obs.destroyed) continue;
    if (obs.r !== undefined) {
      const d = Math.hypot(nx - obs.x, ny - obs.y);
      if (d < obs.r + bot.radius) {
        const a = Math.atan2(ny - obs.y, nx - obs.x);
        nx = obs.x + Math.cos(a) * (obs.r + bot.radius);
        ny = obs.y + Math.sin(a) * (obs.r + bot.radius);
      }
    }
  }
  bot.x = Math.max(bot.radius, Math.min(ARENA_SIZE - bot.radius, nx));
  bot.y = Math.max(bot.radius, Math.min(ARENA_SIZE - bot.radius, ny));
  const jumped = Math.hypot(bot.x - prevX, bot.y - prevY);
  bot.distanceTraveled += jumped;
  bot.stats.distanceTraveled += jumped;

  addParticles(sim, prevX, prevY, '#6eb5ff', 10);
  addParticles(sim, bot.x, bot.y, '#a7e0ff', 8);
  sim.shockwaves.push({ x: bot.x, y: bot.y, r: 5, maxR: 38, color: '#6eb5ff', life: 0.28, maxLife: 0.28 });
  addFloatingText(sim, bot.x, bot.y - 14, 'DASH!', '#6eb5ff');
  logBattle(sim, `🚀 ${bot.name} maakt een Spring-Dash!`);
}

function dropMine(sim, bot) {
  const mod = bot.module;
  bot.energy -= mod.energyCost;
  bot.cooldowns.module = mod.cooldown;
  bot.moduleCooldown = mod.cooldown;
  sim.mineSeq += 1;

  const mx = Math.max(24, Math.min(ARENA_SIZE - 24, bot.x - Math.cos(bot.angle) * (bot.radius + 14)));
  const my = Math.max(24, Math.min(ARENA_SIZE - 24, bot.y - Math.sin(bot.angle) * (bot.radius + 14)));

  sim.mines.push({
    id: `mine-${sim.mineSeq}`,
    owner: bot.id,
    ownerName: bot.name,
    x: mx,
    y: my,
    armTimer: 0.6,
    radius: mod.radius || 48,
    damage: mod.damage || 38,
    color: bot.accentColor || '#ff7a33',
    life: 20,
  });

  addParticles(sim, mx, my, '#ff9d3b', 6);
  addFloatingText(sim, mx, my - 10, 'MIJN', '#ff9d3b');
  logBattle(sim, `💣 ${bot.name} legt een mijn neer!`);
}

function activateModule(sim, bot, enemy) {
  const mod = bot.module;
  if (mod.id === 'mine') {
    dropMine(sim, bot);
    return;
  }

  bot.energy -= mod.energyCost;
  bot.cooldowns.module = mod.cooldown;
  bot.moduleCooldown = mod.cooldown;

  if (mod.id === 'emp') {
    enemy.activeModules.emp = mod.duration || 2.0;
    enemy.energy = Math.max(0, enemy.energy - 20);
    if (enemy.shieldHp > 0) enemy.shieldHp = Math.max(0, enemy.shieldHp - 18);
    addParticles(sim, enemy.x, enemy.y, '#b388ff', 14);
    sim.shockwaves.push({ x: bot.x, y: bot.y, r: 10, maxR: 150, color: '#b388ff', life: 0.4, maxLife: 0.4 });
    logBattle(sim, `⚡ ${bot.name} vuurt EMP Golf op ${enemy.name}!`);
  } else {
    bot.activeModules[mod.id] = mod.duration || 2.5;
    addParticles(sim, bot.x, bot.y, bot.accentColor || '#6eb5ff', 10);
    logBattle(sim, `✨ ${bot.name} activeert ${mod.name}.`);
  }
}

function tryAttack(sim, bot, enemy, distToEnemy, hasLos) {
  const weapon = bot.weapon;
  if (bot.cooldowns.weapon > 0 || bot.energy < weapon.energyCost) return;

  const effectiveRange = weapon.kind === 'melee' ? weapon.range + bot.radius + enemy.radius : weapon.range;
  if (distToEnemy > effectiveRange) return;

  // Finite ammo gate (sawblade has maxAmmo === null -> infinite!)
  if (bot.maxAmmo !== null && bot.ammo <= 0) {
    if (sim.time - bot.lastEmptyLog >= 2.0) {
      bot.lastEmptyLog = sim.time;
      addFloatingText(sim, bot.x, bot.y - 16, 'LEEG!', '#f0b45a');
      logBattle(sim, `🔫 ${bot.name} heeft geen munitie meer!`);
    }
    return;
  }

  // Allow firing even if a destructible barricade is blocking direct LOS (so bots can shoot through barricades!)
  const blockingDestructible = !hasLos ? findBlockingDestructible(bot.x, bot.y, enemy.x, enemy.y, sim.obstacles) : null;
  if (weapon.kind !== 'melee' && !hasLos && !blockingDestructible) return;

  // Fog-of-war vision gate: cannot shoot an unseen enemy unless touching in melee or blasting a destructible barricade
  const closeContact = distToEnemy <= bot.radius + enemy.radius + 22;
  if (!bot.enemyVisible && !closeContact && !blockingDestructible) return;

  const angleToEnemy = Math.atan2(enemy.y - bot.y, enemy.x - bot.x);
  // Require bot's turret/nose to be roughly pointed at target (within ~42 deg) before firing
  if (!closeContact && !blockingDestructible && Math.abs(normalizeAngle(angleToEnemy - bot.angle)) > 0.75) {
    return;
  }
  bot.energy = Math.max(0, bot.energy - weapon.energyCost);
  bot.lowBattery = bot.energy / bot.maxEnergy < 0.25;

  const fireRateMult = bot.tempUpgrades?.rapid_fire > 0 ? 0.5 : 1.0;
  bot.cooldowns.weapon = weapon.cooldown * fireRateMult;

  if (bot.maxAmmo !== null) {
    bot.ammo = Math.max(0, bot.ammo - (weapon.ammoCost ?? 1));
  }
  bot.stats.shotsFired += 1;

  const dmgMult = bot.overdriveTimer > 0 ? 1.35 : 1.0;
  const dmg = weapon.damage * dmgMult;
  const muzzleX = bot.x + Math.cos(angleToEnemy) * (bot.radius + 8);
  const muzzleY = bot.y + Math.sin(angleToEnemy) * (bot.radius + 8);

  if (weapon.kind === 'melee') {
    bot.stats.hitsLanded += 1;
    damageBot(sim, enemy, dmg, bot.name, { isMelee: true, attacker: bot, damageType: 'weapon' });
    addParticles(sim, enemy.x, enemy.y, weapon.color, 8);
    sim.flashes.push({ x: muzzleX, y: muzzleY, color: weapon.color, r: 14, life: 0.1, maxLife: 0.1 });
    return;
  }

  if (weapon.kind === 'flame') {
    if (blockingDestructible) {
      damageObstacle(sim, blockingDestructible, dmg, bot);
    } else {
      bot.stats.hitsLanded += 1;
      damageBot(sim, enemy, dmg, bot.name, { attacker: bot, damageType: 'weapon' });
      enemy.burnTimer = weapon.burnDuration || 2.5;
      enemy.burnDps = weapon.burnDps || 8;
      enemy.burnSource = bot.name;
    }

    for (let i = 0; i < 9; i++) {
      const spread = (sim.rng() - 0.5) * 0.65;
      const spd = 160 + sim.rng() * 140;
      sim.particles.push({
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(angleToEnemy + spread) * spd,
        vy: Math.sin(angleToEnemy + spread) * spd,
        life: 0.28 + sim.rng() * 0.22,
        color: i % 2 === 0 ? '#ff7b29' : '#ffd166',
      });
    }
    sim.flashes.push({ x: muzzleX, y: muzzleY, color: '#ff7b29', r: 16, life: 0.14, maxLife: 0.14 });
    return;
  }

  if (weapon.id === 'railgun') {
    if (blockingDestructible) {
      const bx = blockingDestructible.r !== undefined ? blockingDestructible.x : blockingDestructible.x + blockingDestructible.w / 2;
      const by = blockingDestructible.r !== undefined ? blockingDestructible.y : blockingDestructible.y + blockingDestructible.h / 2;
      sim.beams.push({ x1: muzzleX, y1: muzzleY, x2: bx, y2: by, color: weapon.color, life: 0.24, maxLife: 0.24 });
      damageObstacle(sim, blockingDestructible, dmg, bot);
    } else {
      sim.beams.push({ x1: muzzleX, y1: muzzleY, x2: enemy.x, y2: enemy.y, color: weapon.color, life: 0.24, maxLife: 0.24 });
      bot.stats.hitsLanded += 1;
      damageBot(sim, enemy, dmg, bot.name, { attacker: bot, damageType: 'weapon' });
      applyKnockback(sim, enemy, angleToEnemy, 12);
      addParticles(sim, enemy.x, enemy.y, weapon.color, 10);
    }
    sim.flashes.push({ x: muzzleX, y: muzzleY, color: weapon.color, r: 18, life: 0.14, maxLife: 0.14 });
    sim.screenShake = Math.max(sim.screenShake, 4);
    return;
  }

  sim.projectiles.push({
    owner: bot.id,
    ownerName: bot.name,
    x: muzzleX,
    y: muzzleY,
    vx: Math.cos(angleToEnemy) * (weapon.projectileSpeed || 400),
    vy: Math.sin(angleToEnemy) * (weapon.projectileSpeed || 400),
    damage: dmg,
    color: weapon.color,
    kind: weapon.kind,
    splashRadius: weapon.splashRadius || 0,
    shieldDamageMult: weapon.shieldDamageMult || 1,
    slowDuration: weapon.slowDuration || 0,
    bouncesLeft: weapon.kind === 'projectile' || weapon.kind === 'emp_bolt' ? 1 : 0,
    life: 2.5,
  });
  sim.flashes.push({ x: muzzleX, y: muzzleY, color: weapon.color, r: 12, life: 0.1, maxLife: 0.1 });
}

function findBlockingDestructible(ax, ay, bx, by, obstacles) {
  for (const obs of obstacles || []) {
    if (obs.destroyed || obs.kind !== 'destructible') continue;
    if (!hasLineOfSight(ax, ay, bx, by, [obs])) return obs;
  }
  return null;
}

function damageObstacle(sim, obs, amount, attacker) {
  if (!obs || obs.destroyed || obs.kind !== 'destructible') return;
  obs.hp = Math.max(0, (obs.hp ?? 70) - amount);
  const cx = obs.r !== undefined ? obs.x : obs.x + obs.w / 2;
  const cy = obs.r !== undefined ? obs.y : obs.y + obs.h / 2;
  addParticles(sim, cx, cy, '#f0b45a', 6);

  if (obs.hp <= 0) {
    obs.destroyed = true;
    if (attacker?.stats) attacker.stats.barricadesBroken += 1;
    addParticles(sim, cx, cy, '#ff8a4c', 18);
    sim.shockwaves.push({ x: cx, y: cy, r: 6, maxR: 48, color: '#f0b45a', life: 0.35, maxLife: 0.35 });
    sim.screenShake = Math.max(sim.screenShake, 5);
    logBattle(sim, '🧱 Barricade vernietigd! Voorraad vrijgekomen.');
    if (sim.enablePickups) {
      const dropKind = sim.pickupSeq % 2 === 0 ? 'ammo_crate' : 'battery_cell';
      spawnPickupAt(sim, dropKind, cx, cy, true);
    }
  }
}

function reflectProjectileOffObstacle(p, obs) {
  let nx = 0;
  let ny = 0;
  if (obs.r !== undefined) {
    const dx = p.x - obs.x;
    const dy = p.y - obs.y;
    const d = Math.hypot(dx, dy) || 1;
    nx = dx / d;
    ny = dy / d;
    p.x = obs.x + nx * (obs.r + 3);
    p.y = obs.y + ny * (obs.r + 3);
  } else {
    const left = Math.abs(p.x - obs.x);
    const right = Math.abs(p.x - (obs.x + obs.w));
    const top = Math.abs(p.y - obs.y);
    const bottom = Math.abs(p.y - (obs.y + obs.h));
    const minSide = Math.min(left, right, top, bottom);
    if (minSide === left) { nx = -1; p.x = obs.x - 3; }
    else if (minSide === right) { nx = 1; p.x = obs.x + obs.w + 3; }
    else if (minSide === top) { ny = -1; p.y = obs.y - 3; }
    else { ny = 1; p.y = obs.y + obs.h + 3; }
  }
  const dot = p.vx * nx + p.vy * ny;
  p.vx -= 2 * dot * nx;
  p.vy -= 2 * dot * ny;
}

function updateMines(sim, dt) {
  for (let i = sim.mines.length - 1; i >= 0; i--) {
    const mine = sim.mines[i];
    mine.life -= dt;
    if (mine.life <= 0) {
      sim.mines.splice(i, 1);
      continue;
    }
    if (mine.armTimer > 0) {
      mine.armTimer = Math.max(0, mine.armTimer - dt);
      continue;
    }

    const target = sim.bots.find((b) => b.id !== mine.owner && b.hp > 0);
    if (target && Math.hypot(target.x - mine.x, target.y - mine.y) <= mine.radius + target.radius * 0.5) {
      const ownerBot = sim.bots.find((b) => b.id === mine.owner);
      damageBot(sim, target, mine.damage, mine.ownerName, { attacker: ownerBot, damageType: 'mine' });
      const pushAngle = Math.atan2(target.y - mine.y, target.x - mine.x);
      applyKnockback(sim, target, pushAngle, 24);
      addParticles(sim, mine.x, mine.y, '#ff7a33', 20);
      addParticles(sim, mine.x, mine.y, '#ffd166', 10);
      sim.shockwaves.push({
        x: mine.x,
        y: mine.y,
        r: 6,
        maxR: mine.radius * 1.4,
        color: '#ff7a33',
        life: 0.42,
        maxLife: 0.42,
      });
      sim.screenShake = Math.max(sim.screenShake, 7);
      logBattle(sim, `💥 Mijn van ${mine.ownerName} ontploft bij ${target.name}!`);
      sim.mines.splice(i, 1);
    }
  }
}

function updateProjectiles(sim, dt) {
  for (let i = sim.projectiles.length - 1; i >= 0; i--) {
    const p = sim.projectiles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;

    if (p.life <= 0 || p.x < 0 || p.x > ARENA_SIZE || p.y < 0 || p.y > ARENA_SIZE) {
      if (p.splashRadius > 0) explodeRocket(sim, p);
      sim.projectiles.splice(i, 1);
      continue;
    }

    const hitObs = findHitObstacle(p.x, p.y, sim.obstacles);
    if (hitObs) {
      const attacker = sim.bots.find((b) => b.id === p.owner);
      if (hitObs.kind === 'reflector' && (p.bouncesLeft || 0) > 0) {
        p.bouncesLeft -= 1;
        reflectProjectileOffObstacle(p, hitObs);
        if (attacker?.stats) attacker.stats.ricochets += 1;
        addParticles(sim, p.x, p.y, '#22d3ee', 8);
        continue;
      }
      if (hitObs.kind === 'destructible') {
        damageObstacle(sim, hitObs, p.damage, attacker);
      }
      if (p.splashRadius > 0) explodeRocket(sim, p);
      else addParticles(sim, p.x, p.y, p.color, 5);
      sim.projectiles.splice(i, 1);
      continue;
    }

    const target = sim.bots.find((b) => b.id !== p.owner);
    if (target && Math.hypot(p.x - target.x, p.y - target.y) <= target.radius + 5) {
      const attacker = sim.bots.find((b) => b.id === p.owner);
      if (attacker) attacker.stats.hitsLanded += 1;

      if (p.splashRadius > 0) {
        explodeRocket(sim, p);
      } else {
        damageBot(sim, target, p.damage, p.ownerName, {
          attacker,
          shieldDamageMult: p.shieldDamageMult || 1,
          damageType: 'weapon',
        });
        if (p.slowDuration > 0) {
          target.empSlowTimer = Math.max(target.empSlowTimer, p.slowDuration);
          addFloatingText(sim, target.x, target.y - 18, 'EMP!', '#b388ff');
          addParticles(sim, target.x, target.y, '#b388ff', 10);
        } else {
          addParticles(sim, p.x, p.y, p.color, 7);
        }
      }
      sim.projectiles.splice(i, 1);
    }
  }
}

function explodeRocket(sim, p) {
  const attacker = sim.bots.find((b) => b.id === p.owner);
  for (const bot of sim.bots) {
    const d = Math.hypot(bot.x - p.x, bot.y - p.y);
    if (d <= p.splashRadius + bot.radius) {
      const falloff = bot.id === p.owner ? 0.35 : Math.max(0.4, 1 - d / (p.splashRadius + bot.radius + 10));
      damageBot(sim, bot, p.damage * falloff, p.ownerName, {
        attacker: bot.id !== p.owner ? attacker : null,
        damageType: 'weapon',
      });
      const pushAngle = Math.atan2(bot.y - p.y, bot.x - p.x);
      applyKnockback(sim, bot, pushAngle, 18 * falloff);
    }
  }
  for (const obs of sim.obstacles || []) {
    if (obs.destroyed || obs.kind !== 'destructible') continue;
    const cx = obs.r !== undefined ? obs.x : obs.x + obs.w / 2;
    const cy = obs.r !== undefined ? obs.y : obs.y + obs.h / 2;
    const rad = obs.r !== undefined ? obs.r : Math.max(obs.w, obs.h) / 2;
    if (Math.hypot(cx - p.x, cy - p.y) <= p.splashRadius + rad) {
      damageObstacle(sim, obs, p.damage * 0.8, attacker);
    }
  }
  addParticles(sim, p.x, p.y, '#ff7a33', 18);
  sim.shockwaves.push({
    x: p.x,
    y: p.y,
    r: 6,
    maxR: p.splashRadius,
    color: '#ff7a33',
    life: 0.38,
    maxLife: 0.38,
  });
  sim.screenShake = Math.max(sim.screenShake, 6);
}

function findHitObstacle(x, y, obstacles) {
  for (const obs of obstacles || []) {
    if (obs.destroyed) continue;
    if (obs.r !== undefined) {
      if (Math.hypot(x - obs.x, y - obs.y) <= obs.r) return obs;
    } else if (x >= obs.x && x <= obs.x + obs.w && y >= obs.y && y <= obs.y + obs.h) {
      return obs;
    }
  }
  return null;
}

function updateBeams(sim, dt) {
  for (let i = sim.beams.length - 1; i >= 0; i--) {
    sim.beams[i].life -= dt;
    if (sim.beams[i].life <= 0) sim.beams.splice(i, 1);
  }
}

function decayEffects(sim, dt) {
  for (let i = sim.particles.length - 1; i >= 0; i--) {
    const pt = sim.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) sim.particles.splice(i, 1);
  }

  for (let i = sim.floatingTexts.length - 1; i >= 0; i--) {
    sim.floatingTexts[i].life -= dt;
    sim.floatingTexts[i].y -= 14 * dt;
    if (sim.floatingTexts[i].life <= 0) sim.floatingTexts.splice(i, 1);
  }

  for (let i = sim.shockwaves.length - 1; i >= 0; i--) {
    const sw = sim.shockwaves[i];
    sw.life -= dt;
    const progress = 1 - Math.max(0, sw.life / sw.maxLife);
    sw.r = sw.maxR * progress;
    if (sw.life <= 0) sim.shockwaves.splice(i, 1);
  }

  for (let i = sim.flashes.length - 1; i >= 0; i--) {
    sim.flashes[i].life -= dt;
    if (sim.flashes[i].life <= 0) sim.flashes.splice(i, 1);
  }

  for (const b of sim.bots) {
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
  }

  if (sim.screenShake > 0) sim.screenShake = Math.max(0, sim.screenShake - dt * 20);
}

function damageBot(sim, bot, rawAmount, sourceName, opts = {}) {
  if (rawAmount <= 0 || bot.hp <= 0) return;

  const {
    bypassShield = false,
    bypassArmor = false,
    isHazard = false,
    isDot = false,
    isMelee = false,
    shieldDamageMult = 1,
    attacker = null,
    damageType = 'weapon',
  } = opts;

  if (!isHazard && !isDot && bot.shieldSpec?.dodgeChance && sim.rng() < bot.shieldSpec.dodgeChance) {
    addFloatingText(sim, bot.x, bot.y - 12, 'ONTWEKEN', '#a7e0ff');
    return;
  }

  let amount = rawAmount;
  bot.lastDamageTime = sim.time;

  // Heavy Armor temp upgrade: 40% damage reduction + 10 bonus armor
  if (bot.tempUpgrades?.heavy_armor > 0 && !isHazard) {
    amount *= 0.6;
  }

  if (bot.activeModules.shield) {
    const blocked = amount * 0.9;
    bot.stats.shieldAbsorbed += blocked;
    amount *= 0.1;
    if (!isDot) addFloatingText(sim, bot.x, bot.y - 5, 'Geblokkeerd', '#a7e0ff');
  }

  let absorbedByShield = 0;
  if (!bypassShield && bot.shieldHp > 0 && amount > 0) {
    const shieldHit = amount * shieldDamageMult;
    if (bot.shieldHp >= shieldHit) {
      bot.shieldHp -= shieldHit;
      absorbedByShield = amount;
      bot.stats.shieldAbsorbed += amount;
      amount = 0;
    } else {
      const coveredRatio = bot.shieldHp / shieldHit;
      absorbedByShield = amount * coveredRatio;
      bot.stats.shieldAbsorbed += absorbedByShield;
      amount -= absorbedByShield;
      bot.shieldHp = 0;
      addFloatingText(sim, bot.x, bot.y - 18, 'SCHILD KAPOT!', '#6eb5ff');
      addParticles(sim, bot.x, bot.y, '#6eb5ff', 10);
    }
  }

  let hpDamage = 0;
  if (amount > 0) {
    const bonusArmor = bot.tempUpgrades?.heavy_armor > 0 ? 10 : 0;
    if (isDot || bypassArmor) hpDamage = amount;
    else if (isHazard) hpDamage = Math.max(0.05, amount);
    else hpDamage = Math.max(0.5, amount - (bot.armor + bonusArmor));
    bot.hp = Math.max(0, bot.hp - hpDamage);
  }

  if (isHazard) bot.stats.hazardDamageTaken += hpDamage;

  if (isMelee && bot.shieldSpec?.meleeReflect && attacker && attacker.id !== bot.id && attacker.hp > 0) {
    const reflect = bot.shieldSpec.meleeReflect;
    attacker.hp = Math.max(0, attacker.hp - reflect);
    bot.stats.damageDealt += reflect;
    addFloatingText(sim, attacker.x, attacker.y - 12, `-${reflect} REFLECT`, '#f0b45a');
  }

  const totalDealt = hpDamage + absorbedByShield;
  const effAttacker = attacker || sim.bots.find((b) => b.id !== bot.id && b.name === sourceName);
  if (effAttacker && effAttacker.stats && !isHazard) {
    effAttacker.stats.damageDealt += totalDealt;
    if (damageType === 'mine') effAttacker.stats.mineDamage += totalDealt;
    else effAttacker.stats.weaponDamage += totalDealt;

    // Vampiric temp upgrade: heal attacker for 40% of weapon damage dealt
    if (damageType === 'weapon' && effAttacker.tempUpgrades?.vampiric > 0 && totalDealt > 0) {
      healBot(sim, effAttacker, totalDealt * 0.4, { silent: true });
    }
  }

  if (!isDot) bot.hitFlash = 0.14;

  if (bot.hp === 0 && !bot._exploded) {
    bot._exploded = true;
    addParticles(sim, bot.x, bot.y, '#ff7a33', 28);
    addParticles(sim, bot.x, bot.y, '#ffe08a', 18);
    addParticles(sim, bot.x, bot.y, bot.accentColor || '#6eb5ff', 14);
    sim.shockwaves.push({ x: bot.x, y: bot.y, r: 10, maxR: 95, color: '#ff8a4c', life: 0.55, maxLife: 0.55 });
    sim.shockwaves.push({ x: bot.x, y: bot.y, r: 4, maxR: 60, color: '#ffffff', life: 0.38, maxLife: 0.38 });
    sim.screenShake = 11;
    logBattle(sim, `💥 ${bot.name} is uitgeschakeld!`);
  }

  if (!isHazard && !isDot && totalDealt >= 1) {
    const color = hpDamage > 0 ? '#d46a6a' : '#6eb5ff';
    addFloatingText(sim, bot.x, bot.y - 10, `-${Math.round(totalDealt)}`, color);
    logBattle(sim, `${sourceName} raakte ${bot.name} voor ${Math.round(totalDealt)} schade.`);
  } else if (isHazard && (!bot._lastHazardLog || sim.time - bot._lastHazardLog >= 0.8)) {
    bot._lastHazardLog = sim.time;
    addFloatingText(sim, bot.x, bot.y - 10, `-${Math.max(1, Math.round(hpDamage))}`, '#ff7a33');
    logBattle(sim, `🔥 Lava brandt ${bot.name} (-${Math.max(1, Math.round(hpDamage))} HP).`);
  }
}

function healBot(sim, bot, amount, { silent = false } = {}) {
  if (amount <= 0 || bot.hp <= 0) return;
  const oldHp = bot.hp;
  bot.hp = Math.min(bot.maxHp, bot.hp + amount);
  const healed = bot.hp - oldHp;
  if (!silent && healed > 0.5) {
    addFloatingText(sim, bot.x, bot.y - 10, `+${Math.round(healed)}`, '#3d9a7a');
  }
}

function applyKnockback(sim, bot, angle, force) {
  bot.x = Math.max(bot.radius, Math.min(ARENA_SIZE - bot.radius, bot.x + Math.cos(angle) * force));
  bot.y = Math.max(bot.radius, Math.min(ARENA_SIZE - bot.radius, bot.y + Math.sin(angle) * force));
}

function checkWinCondition(sim) {
  const botA = sim.bots[0];
  const botB = sim.bots[1];

  if (botA.hp <= 0 && botB.hp <= 0) sim.winner = 'draw';
  else if (botA.hp <= 0) sim.winner = 'B';
  else if (botB.hp <= 0) sim.winner = 'A';
  else if (sim.time >= sim.maxTime) {
    const hpPercentA = botA.hp / botA.maxHp;
    const hpPercentB = botB.hp / botB.maxHp;
    if (Math.abs(hpPercentA - hpPercentB) < 0.01) sim.winner = 'draw';
    else sim.winner = hpPercentA > hpPercentB ? 'A' : 'B';
  }
}

function addParticles(sim, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    sim.particles.push({
      x,
      y,
      vx: (sim.rng() - 0.5) * 110,
      vy: (sim.rng() - 0.5) * 110,
      life: 0.45 + sim.rng() * 0.45,
      color,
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
 * Produce a structured Dutch post-match tactical breakdown & actionable tips.
 */
export function analyzeBattle(sim) {
  const [botA, botB] = sim.bots;
  const arenaName = sim.arena?.name || sim.arenaId;

  function summarize(bot, enemy) {
    const st = bot.stats;
    const accuracy = st.shotsFired > 0 ? Math.round((st.hitsLanded / st.shotsFired) * 100) : 0;
    const batteryPct = bot.maxEnergy > 0 ? Math.round((bot.energy / bot.maxEnergy) * 100) : 0;
    const topRuleEntry = Object.entries(st.ruleCounts || {}).sort((a, b) => b[1] - a[1])[0];
    const tips = [];

    if (bot.maxAmmo !== null && bot.ammo <= 0) {
      tips.push('Munitie raakte op! Voeg "Munitie op -> Zoek munitie" of "Nood-ram" toe aan je programma, of kies het Zaagblad.');
    }
    if (batteryPct < 20) {
      tips.push('Batterij liep bijna leeg: installeer Diagnostiek-Chip + "Batterij laag -> Zoek batterij" of investeer in Energie-upgrades.');
    }
    if (st.hazardDamageTaken > 18) {
      tips.push('Veel lava-schade opgelopen: gebruik Lidar + "In gevaar -> Ontsnap gevaar" of Hover-Thrusters.');
    }
    if (sim.arenaId === 'swamp' && (bot.drivetrainSpec?.mudResist || 0) < 0.5) {
      tips.push('Modder remde deze bot af: schakel naar Rupsbanden of Hover-Thrusters.');
    }
    if (enemy.stats.shieldAbsorbed > 45 && bot.weapon.id !== 'emp_cannon') {
      tips.push(`${enemy.name} blokkeerde ${Math.round(enemy.stats.shieldAbsorbed)} schade met schilden: EMP-Kanon breekt schilden 2,5x sneller!`);
    }
    if (st.cratesGrabbed === 0 && st.upgradesGrabbed === 0 && sim.enablePickups && sim.time > 10) {
      tips.push('Geen voorraadkisten of upgrades gepakt: probeer de preset "Voorraad-Jager" om munitie & tijdelijke upgrades te kapen.');
    }
    if (tips.length < 2) {
      tips.push(
        bot.hp > 0
          ? `Sterk gereden (${Math.round(st.distanceTraveled)} px) en ${Math.round(st.damageDealt)} schade uitgedeeld!`
          : `Benut obstakels met "Dekking & Piek" of pas je budget-verdeling aan tegen ${enemy.name}.`
      );
    }
    if (tips.length < 2) {
      tips.push('Gebruik verwoestbare barricades voor extra voorraad of schiet via Reflector-pilaren!');
    }

    return {
      id: bot.id,
      name: bot.name,
      hpLeft: Math.round(bot.hp),
      maxHp: bot.maxHp,
      shieldLeft: Math.round(bot.shieldHp),
      maxShieldHp: bot.maxShieldHp,
      ammoLeft: bot.ammo,
      maxAmmo: bot.maxAmmo,
      batteryPct,
      damageDealt: Math.round(st.damageDealt),
      weaponDamage: Math.round(st.weaponDamage),
      mineDamage: Math.round(st.mineDamage),
      hazardDamageTaken: Math.round(st.hazardDamageTaken),
      shieldAbsorbed: Math.round(st.shieldAbsorbed),
      shotsFired: st.shotsFired,
      hitsLanded: st.hitsLanded,
      accuracy,
      pickupsGrabbed: st.pickupsGrabbed,
      cratesGrabbed: st.cratesGrabbed,
      upgradesGrabbed: st.upgradesGrabbed,
      barricadesBroken: st.barricadesBroken,
      ricochets: st.ricochets,
      distanceTraveled: Math.round(st.distanceTraveled),
      topRule: topRuleEntry ? topRuleEntry[0] : 'always->attack',
      tips: tips.slice(0, 3),
    };
  }

  const sumA = summarize(botA, botB);
  const sumB = summarize(botB, botA);
  const winnerName = sim.winner === 'A' ? botA.name : sim.winner === 'B' ? botB.name : 'Gelijkspel';

  return {
    arenaId: sim.arenaId,
    arenaName,
    durationSec: Number(sim.time.toFixed(1)),
    winner: sim.winner,
    winnerName,
    headline:
      sim.winner === 'draw'
        ? `Gelijkspel in ${arenaName} na ${sim.time.toFixed(1)}s`
        : `${winnerName} wint in ${arenaName} (${sim.time.toFixed(1)}s)`,
    bots: [sumA, sumB],
    tips: { A: sumA.tips, B: sumB.tips },
  };
}

/**
 * Run a full battle from start to finish synchronously.
 */
export function runFullBattle(botA, botB, arenaId, opts = {}) {
  const sim = createBattle(botA, botB, arenaId, opts);
  const fixedDt = 1 / 60;
  let steps = 0;
  const maxSteps = (opts.maxTime || 60) * 60 + 100;

  while (!sim.winner && steps < maxSteps) {
    stepBattle(sim, fixedDt);
    steps++;
  }

  return sim;
}
