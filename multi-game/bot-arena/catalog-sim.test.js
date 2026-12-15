import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CHASSIS, getChassis, WEAPONS, getWeapon, MODULES, getModule, computeBotStats } from './parts.js';
import { ARENAS, getArena, ARENA_SIZE } from './arenas.js';
import { CONDITIONS, ACTIONS, PROGRAM_PRESETS, sanitizeRules, validateBotConfig, evaluateProgram, CONDITION_META, ACTION_META } from './program.js';

describe('parts.js', () => {
  describe('CHASSIS', () => {
    it('should have all 4 chassis', () => {
      assert.equal(CHASSIS.length, 4);
      const ids = CHASSIS.map((c) => c.id);
      assert.ok(ids.includes('scout'));
      assert.ok(ids.includes('tank'));
      assert.ok(ids.includes('sniper'));
      assert.ok(ids.includes('striker'));
    });

    it('should have valid sprite paths', () => {
      CHASSIS.forEach((c) => {
        assert.match(c.sprite, /^\.\/assets\/bot-\w+\.png$/);
      });
    });

    it('should have all required fields', () => {
      CHASSIS.forEach((c) => {
        assert.ok(typeof c.id === 'string');
        assert.ok(typeof c.name === 'string');
        assert.ok(typeof c.description === 'string');
        assert.ok(typeof c.sprite === 'string');
        assert.ok(typeof c.maxHp === 'number' && c.maxHp > 0);
        assert.ok(typeof c.speed === 'number' && c.speed > 0);
        assert.ok(typeof c.turnSpeed === 'number' && c.turnSpeed > 0);
        assert.ok(typeof c.radius === 'number' && c.radius > 0);
        assert.ok(typeof c.armor === 'number');
        assert.ok(typeof c.energyMax === 'number' && c.energyMax > 0);
        assert.ok(typeof c.energyRegen === 'number' && c.energyRegen > 0);
        assert.ok(typeof c.defaultColor === 'string');
      });
    });

    it('getChassis should return correct chassis', () => {
      const scout = getChassis('scout');
      assert.ok(scout);
      assert.equal(scout.id, 'scout');
      
      const invalid = getChassis('invalid');
      assert.equal(invalid, null);
    });
  });

  describe('WEAPONS', () => {
    it('should have all 6 weapons', () => {
      assert.equal(WEAPONS.length, 6);
      const ids = WEAPONS.map((w) => w.id);
      assert.ok(ids.includes('plasma'));
      assert.ok(ids.includes('railgun'));
      assert.ok(ids.includes('sawblade'));
      assert.ok(ids.includes('rocket'));
      assert.ok(ids.includes('flamethrower'));
      assert.ok(ids.includes('emp_cannon'));
    });

    it('should have valid kinds', () => {
      const validKinds = ['projectile', 'beam', 'melee', 'rocket', 'flame', 'emp_bolt'];
      WEAPONS.forEach((w) => {
        assert.ok(validKinds.includes(w.kind), `Weapon ${w.id} has invalid kind: ${w.kind}`);
      });
    });

    it('should have all required fields', () => {
      WEAPONS.forEach((w) => {
        assert.ok(typeof w.id === 'string');
        assert.ok(typeof w.name === 'string');
        assert.ok(typeof w.description === 'string');
        assert.ok(typeof w.damage === 'number' && w.damage > 0);
        assert.ok(typeof w.range === 'number' && w.range > 0);
        assert.ok(typeof w.cooldown === 'number' && w.cooldown > 0);
        assert.ok(typeof w.energyCost === 'number' && w.energyCost >= 0);
        assert.ok(typeof w.projectileSpeed === 'number');
        assert.ok(typeof w.splashRadius === 'number');
        assert.ok(typeof w.kind === 'string');
        assert.ok(typeof w.color === 'string');
      });
    });

    it('getWeapon should return correct weapon', () => {
      const plasma = getWeapon('plasma');
      assert.ok(plasma);
      assert.equal(plasma.id, 'plasma');
      
      const invalid = getWeapon('invalid');
      assert.equal(invalid, null);
    });
  });

  describe('MODULES', () => {
    it('should have all 5 modules', () => {
      assert.equal(MODULES.length, 5);
      const ids = MODULES.map((m) => m.id);
      assert.ok(ids.includes('shield'));
      assert.ok(ids.includes('turbo'));
      assert.ok(ids.includes('repair'));
      assert.ok(ids.includes('emp'));
      assert.ok(ids.includes('mine'));
    });

    it('should have all required fields', () => {
      MODULES.forEach((m) => {
        assert.ok(typeof m.id === 'string');
        assert.ok(typeof m.name === 'string');
        assert.ok(typeof m.description === 'string');
        assert.ok(typeof m.cooldown === 'number' && m.cooldown > 0);
        assert.ok(typeof m.energyCost === 'number' && m.energyCost > 0);
        if (m.kind !== 'mine') {
          assert.ok(typeof m.duration === 'number' && m.duration > 0, `Module ${m.id} missing duration`);
          assert.ok(typeof m.power === 'number', `Module ${m.id} missing power`);
        } else {
          assert.equal(m.kind, 'mine');
          assert.ok(typeof m.damage === 'number' && m.damage > 0);
          assert.ok(typeof m.radius === 'number' && m.radius > 0);
        }
      });
    });

    it('getModule should return correct module', () => {
      const shield = getModule('shield');
      assert.ok(shield);
      assert.equal(shield.id, 'shield');
      
      const mine = getModule('mine');
      assert.ok(mine);
      assert.equal(mine.id, 'mine');
      
      const invalid = getModule('invalid');
      assert.equal(invalid, null);
    });
  });

  describe('computeBotStats', () => {
    it('should compute valid stats for scout+plasma', () => {
      const stats = computeBotStats({ chassis: 'scout', weapon: 'plasma' });
      
      assert.ok(typeof stats.hp === 'number');
      assert.ok(stats.hp >= 0 && stats.hp <= 100);
      assert.ok(typeof stats.speed === 'number');
      assert.ok(stats.speed >= 0 && stats.speed <= 100);
      assert.ok(typeof stats.firepower === 'number');
      assert.ok(stats.firepower >= 0 && stats.firepower <= 100);
      assert.ok(typeof stats.range === 'number');
      assert.ok(stats.range >= 0 && stats.range <= 100);
      assert.ok(typeof stats.defense === 'number');
      assert.ok(stats.defense >= 0 && stats.defense <= 100);
      assert.ok(stats.raw);
      assert.equal(stats.raw.chassis.id, 'scout');
      assert.equal(stats.raw.weapon.id, 'plasma');
    });

    it('should throw on invalid chassis', () => {
      assert.throws(() => computeBotStats({ chassis: 'invalid', weapon: 'plasma' }));
    });

    it('should throw on invalid weapon', () => {
      assert.throws(() => computeBotStats({ chassis: 'scout', weapon: 'invalid' }));
    });
  });
});

describe('arenas.js', () => {
  describe('ARENA_SIZE', () => {
    it('should be 600', () => {
      assert.equal(ARENA_SIZE, 600);
    });
  });

  describe('ARENAS', () => {
    it('should have all 6 arenas', () => {
      assert.equal(ARENAS.length, 6);
      const ids = ARENAS.map((a) => a.id);
      assert.ok(ids.includes('colosseum'));
      assert.ok(ids.includes('lava'));
      assert.ok(ids.includes('neon'));
      assert.ok(ids.includes('dome'));
      assert.ok(ids.includes('ice'));
      assert.ok(ids.includes('swamp'));
    });

    it('should have valid floor paths', () => {
      ARENAS.forEach((a) => {
        assert.match(a.floor, /^\.\/assets\/arena-\w+\.jpg$/);
      });
    });

    it('colosseum should have 8 obstacles', () => {
      const colosseum = getArena('colosseum');
      assert.equal(colosseum.obstacles.length, 8);
      assert.equal(colosseum.hazards.length, 0);
    });

    it('lava should have central hazard and corner obstacles', () => {
      const lava = getArena('lava');
      assert.equal(lava.obstacles.length, 6);
      assert.equal(lava.hazards.length, 1);
      
      const hazard = lava.hazards[0];
      assert.equal(hazard.x, 300);
      assert.equal(hazard.y, 300);
      assert.equal(hazard.r, 92);
      assert.equal(hazard.dps, 20);
      assert.equal(hazard.kind, 'lava');
    });

    it('neon should have 10 walls', () => {
      const neon = getArena('neon');
      assert.equal(neon.obstacles.length, 10);
      assert.equal(neon.hazards.length, 0);
    });

    it('dome should have central energy zone and side walls', () => {
      const dome = getArena('dome');
      assert.equal(dome.obstacles.length, 6);
      assert.equal(dome.hazards.length, 1);
      
      const hazard = dome.hazards[0];
      assert.equal(hazard.x, 300);
      assert.equal(hazard.y, 300);
      assert.equal(hazard.r, 96);
      assert.equal(hazard.energyPerSec, 24);
      assert.equal(hazard.healPerSec, 4);
      assert.equal(hazard.kind, 'energy');
    });

    it('all arenas should have 2 spawns', () => {
      ARENAS.forEach((a) => {
        assert.equal(a.spawns.length, 2);
        a.spawns.forEach((s) => {
          assert.ok(typeof s.x === 'number');
          assert.ok(typeof s.y === 'number');
          assert.ok(typeof s.angle === 'number');
        });
      });
    });

    it('spawns should be clear of obstacles', () => {
      ARENAS.forEach((arena) => {
        arena.spawns.forEach((spawn) => {
          arena.obstacles.forEach((obs) => {
            if (obs.r !== undefined) {
              // Circular obstacle
              const dist = Math.hypot(spawn.x - obs.x, spawn.y - obs.y);
              assert.ok(dist > obs.r, `Spawn ${spawn.x},${spawn.y} overlaps circular obstacle at ${obs.x},${obs.y}`);
            } else {
              // Rectangular obstacle
              const inX = spawn.x >= obs.x && spawn.x <= obs.x + obs.w;
              const inY = spawn.y >= obs.y && spawn.y <= obs.y + obs.h;
              assert.ok(!(inX && inY), `Spawn ${spawn.x},${spawn.y} overlaps rectangular obstacle at ${obs.x},${obs.y}`);
            }
          });
        });
      });
    });

    it('spawns should be clear of hazards', () => {
      ARENAS.forEach((arena) => {
        arena.spawns.forEach((spawn) => {
          arena.hazards.forEach((hazard) => {
            const dist = Math.hypot(spawn.x - hazard.x, spawn.y - hazard.y);
            assert.ok(dist > hazard.r, `Spawn ${spawn.x},${spawn.y} overlaps hazard at ${hazard.x},${hazard.y}`);
          });
        });
      });
    });

    it('getArena should return correct arena', () => {
      const colosseum = getArena('colosseum');
      assert.ok(colosseum);
      assert.equal(colosseum.id, 'colosseum');
      
      const invalid = getArena('invalid');
      assert.equal(invalid, null);
    });
  });
});

describe('program.js', () => {
  describe('CONDITIONS', () => {
    it('should have all 23 conditions', () => {
      assert.equal(CONDITIONS.length, 23);
      assert.ok(CONDITIONS.includes('always'));
      assert.ok(CONDITIONS.includes('enemy_close'));
      assert.ok(CONDITIONS.includes('enemy_far'));
      assert.ok(CONDITIONS.includes('enemy_in_range'));
      assert.ok(CONDITIONS.includes('self_low_hp'));
      assert.ok(CONDITIONS.includes('enemy_low_hp'));
      assert.ok(CONDITIONS.includes('module_ready'));
      assert.ok(CONDITIONS.includes('in_hazard'));
      assert.ok(CONDITIONS.includes('near_wall'));
      assert.ok(CONDITIONS.includes('cover_available'));
      assert.ok(CONDITIONS.includes('terrain_slow'));
      assert.ok(CONDITIONS.includes('incoming_fire'));
      assert.ok(CONDITIONS.includes('enemy_shield_up'));
      assert.ok(CONDITIONS.includes('shield_broken'));
      assert.ok(CONDITIONS.includes('pickup_nearby'));
      assert.ok(CONDITIONS.includes('enemy_visible'));
      assert.ok(CONDITIONS.includes('enemy_lost'));
    });
  });

  describe('ACTIONS', () => {
    it('should have all 19 actions', () => {
      assert.equal(ACTIONS.length, 19);
      assert.ok(ACTIONS.includes('attack'));
      assert.ok(ACTIONS.includes('rush'));
      assert.ok(ACTIONS.includes('kite'));
      assert.ok(ACTIONS.includes('strafe'));
      assert.ok(ACTIONS.includes('take_cover'));
      assert.ok(ACTIONS.includes('use_module'));
      assert.ok(ACTIONS.includes('evade_hazard'));
      assert.ok(ACTIONS.includes('roam_attack'));
      assert.ok(ACTIONS.includes('patrol'));
      assert.ok(ACTIONS.includes('dodge_dash'));
      assert.ok(ACTIONS.includes('grab_pickup'));
      assert.ok(ACTIONS.includes('drop_mine'));
      assert.ok(ACTIONS.includes('search_sweep'));
      assert.ok(ACTIONS.includes('ambush_hide'));
    });

    it('ACTION_META should have entries for all actions', () => {
      for (const a of ACTIONS) {
        assert.ok(ACTION_META[a], `ACTION_META missing entry for ${a}`);
        assert.equal(ACTION_META[a].id, a);
        assert.ok(ACTION_META[a].label, `ACTION_META[${a}] missing label`);
      }
    });
  });

  describe('CONDITION_META', () => {
    it('should have entries for all conditions', () => {
      for (const c of CONDITIONS) {
        assert.ok(CONDITION_META[c], `CONDITION_META missing entry for ${c}`);
        assert.equal(CONDITION_META[c].id, c);
        assert.ok(CONDITION_META[c].label, `CONDITION_META[${c}] missing label`);
        assert.ok(CONDITION_META[c].sensor, `CONDITION_META[${c}] missing sensor`);
      }
    });
  });

  describe('PROGRAM_PRESETS', () => {
    it('should have all 9 presets', () => {
      assert.equal(PROGRAM_PRESETS.length, 9);
      const ids = PROGRAM_PRESETS.map((p) => p.id);
      assert.ok(ids.includes('sniper_kite'));
      assert.ok(ids.includes('berserker_ram'));
      assert.ok(ids.includes('fort_tank'));
      assert.ok(ids.includes('allround'));
      assert.ok(ids.includes('mine_trap'));
      assert.ok(ids.includes('powerup_hunter'));
      assert.ok(ids.includes('spook_jager'));
    });

    it('should have valid rules', () => {
      PROGRAM_PRESETS.forEach((preset) => {
        assert.ok(Array.isArray(preset.rules));
        assert.ok(preset.rules.length > 0);
        
        preset.rules.forEach((rule) => {
          assert.ok(CONDITIONS.includes(rule.condition));
          assert.ok(ACTIONS.includes(rule.action));
        });
      });
    });
  });

  describe('sanitizeRules', () => {
    it('should filter invalid conditions', () => {
      const rules = [
        { condition: 'always', action: 'attack' },
        { condition: 'invalid', action: 'attack' },
        { condition: 'enemy_close', action: 'rush' },
      ];
      const sanitized = sanitizeRules(rules);
      assert.equal(sanitized.length, 2);
    });

    it('should filter invalid actions', () => {
      const rules = [
        { condition: 'always', action: 'attack' },
        { condition: 'always', action: 'invalid' },
        { condition: 'enemy_close', action: 'rush' },
      ];
      const sanitized = sanitizeRules(rules);
      assert.equal(sanitized.length, 2);
    });

    it('should return empty array for non-array input', () => {
      assert.deepEqual(sanitizeRules(null), []);
      assert.deepEqual(sanitizeRules(undefined), []);
      assert.deepEqual(sanitizeRules('invalid'), []);
    });
  });

  describe('validateBotConfig', () => {
    it('should validate correct config', () => {
      const config = {
        name: 'Test Bot',
        chassis: 'scout',
        weapon: 'plasma',
        module: 'shield',
        program: [{ condition: 'always', action: 'attack' }],
      };
      const result = validateBotConfig(config);
      assert.equal(result.valid, true);
      assert.equal(result.errors.length, 0);
      assert.ok(result.config);
    });

    it('should reject missing name', () => {
      const config = {
        chassis: 'scout',
        weapon: 'plasma',
        module: 'shield',
        program: [{ condition: 'always', action: 'attack' }],
      };
      const result = validateBotConfig(config);
      assert.equal(result.valid, false);
      assert.ok(result.errors.some((e) => e.includes('Naam')));
    });

    it('should reject invalid chassis', () => {
      const config = {
        name: 'Test Bot',
        chassis: 'invalid',
        weapon: 'plasma',
        module: 'shield',
        program: [{ condition: 'always', action: 'attack' }],
      };
      const result = validateBotConfig(config);
      assert.equal(result.valid, false);
      assert.ok(result.errors.some((e) => e.includes('chassis')));
    });

    it('should reject invalid weapon', () => {
      const config = {
        name: 'Test Bot',
        chassis: 'scout',
        weapon: 'invalid',
        module: 'shield',
        program: [{ condition: 'always', action: 'attack' }],
      };
      const result = validateBotConfig(config);
      assert.equal(result.valid, false);
      assert.ok(result.errors.some((e) => e.includes('wapen')));
    });

    it('should reject invalid module', () => {
      const config = {
        name: 'Test Bot',
        chassis: 'scout',
        weapon: 'plasma',
        module: 'invalid',
        program: [{ condition: 'always', action: 'attack' }],
      };
      const result = validateBotConfig(config);
      assert.equal(result.valid, false);
      assert.ok(result.errors.some((e) => e.includes('module')));
    });

    it('should reject empty program', () => {
      const config = {
        name: 'Test Bot',
        chassis: 'scout',
        weapon: 'plasma',
        module: 'shield',
        program: [],
      };
      const result = validateBotConfig(config);
      assert.equal(result.valid, false);
      assert.ok(result.errors.some((e) => e.includes('Programma')));
    });

    it('should reject non-object input', () => {
      const result = validateBotConfig(null);
      assert.equal(result.valid, false);
      assert.ok(result.errors.length > 0);
    });
  });

  describe('evaluateProgram', () => {
    const arena = { hazards: [] };
    const weapon = { range: 200 };
    const moduleSpec = { energyCost: 30 };

    it('should return fallback when no rules match', () => {
      const bot = { program: [], hp: 100, maxHp: 100, energy: 100, moduleCooldown: 0, x: 0, y: 0 };
      const enemy = { hp: 100, maxHp: 100, x: 500, y: 500 };
      
      const result = evaluateProgram(bot, enemy, arena, weapon, moduleSpec);
      assert.equal(result.ruleIndex, -1);
      assert.equal(result.condition, 'always');
      assert.equal(result.action, 'attack');
      assert.equal(result.label, 'Val aan');
    });

    it('should match always condition', () => {
      const bot = { program: [{ condition: 'always', action: 'strafe' }], hp: 100, maxHp: 100, energy: 100, moduleCooldown: 0, x: 0, y: 0 };
      const enemy = { hp: 100, maxHp: 100, x: 500, y: 500 };
      
      const result = evaluateProgram(bot, enemy, arena, weapon, moduleSpec);
      assert.equal(result.ruleIndex, 0);
      assert.equal(result.condition, 'always');
      assert.equal(result.action, 'strafe');
    });

    it('should match enemy_close condition', () => {
      const bot = { program: [{ condition: 'enemy_close', action: 'attack' }], hp: 100, maxHp: 100, energy: 100, moduleCooldown: 0, x: 0, y: 0 };
      const enemy = { hp: 100, maxHp: 100, x: 50, y: 0 };
      
      const result = evaluateProgram(bot, enemy, arena, weapon, moduleSpec);
      assert.equal(result.ruleIndex, 0);
      assert.equal(result.action, 'attack');
    });

    it('should match enemy_far condition', () => {
      const bot = { program: [{ condition: 'enemy_far', action: 'rush' }], hp: 100, maxHp: 100, energy: 100, moduleCooldown: 0, x: 0, y: 0 };
      const enemy = { hp: 100, maxHp: 100, x: 300, y: 0 };
      
      const result = evaluateProgram(bot, enemy, arena, weapon, moduleSpec);
      assert.equal(result.ruleIndex, 0);
      assert.equal(result.action, 'rush');
    });

    it('should match enemy_in_range condition', () => {
      const bot = { program: [{ condition: 'enemy_in_range', action: 'attack' }], hp: 100, maxHp: 100, energy: 100, moduleCooldown: 0, x: 0, y: 0 };
      const enemy = { hp: 100, maxHp: 100, x: 150, y: 0 };
      
      const result = evaluateProgram(bot, enemy, arena, weapon, moduleSpec);
      assert.equal(result.ruleIndex, 0);
      assert.equal(result.action, 'attack');
    });

    it('should match self_low_hp condition', () => {
      const bot = { program: [{ condition: 'self_low_hp', action: 'take_cover' }], hp: 20, maxHp: 100, energy: 100, moduleCooldown: 0, x: 0, y: 0 };
      const enemy = { hp: 100, maxHp: 100, x: 500, y: 500 };
      
      const result = evaluateProgram(bot, enemy, arena, weapon, moduleSpec);
      assert.equal(result.ruleIndex, 0);
      assert.equal(result.action, 'take_cover');
    });

    it('should match enemy_low_hp condition', () => {
      const bot = { program: [{ condition: 'enemy_low_hp', action: 'rush' }], hp: 100, maxHp: 100, energy: 100, moduleCooldown: 0, x: 0, y: 0 };
      const enemy = { hp: 20, maxHp: 100, x: 500, y: 500 };
      
      const result = evaluateProgram(bot, enemy, arena, weapon, moduleSpec);
      assert.equal(result.ruleIndex, 0);
      assert.equal(result.action, 'rush');
    });

    it('should match module_ready condition', () => {
      const bot = { program: [{ condition: 'module_ready', action: 'use_module' }], hp: 100, maxHp: 100, energy: 50, moduleCooldown: 0, x: 0, y: 0 };
      const enemy = { hp: 100, maxHp: 100, x: 500, y: 500 };
      
      const result = evaluateProgram(bot, enemy, arena, weapon, moduleSpec);
      assert.equal(result.ruleIndex, 0);
      assert.equal(result.action, 'use_module');
    });

    it('should match in_hazard condition', () => {
      const hazardArena = { hazards: [{ x: 50, y: 50, r: 30 }] };
      const bot = { program: [{ condition: 'in_hazard', action: 'evade_hazard' }], hp: 100, maxHp: 100, energy: 100, moduleCooldown: 0, x: 50, y: 50 };
      const enemy = { hp: 100, maxHp: 100, x: 500, y: 500 };
      
      const result = evaluateProgram(bot, enemy, hazardArena, weapon, moduleSpec);
      assert.equal(result.ruleIndex, 0);
      assert.equal(result.action, 'evade_hazard');
    });

    it('should return first matching rule', () => {
      const bot = { program: [
        { condition: 'enemy_close', action: 'attack' },
        { condition: 'always', action: 'strafe' },
      ], hp: 100, maxHp: 100, energy: 100, moduleCooldown: 0, x: 0, y: 0 };
      const enemy = { hp: 100, maxHp: 100, x: 50, y: 0 };
      
      const result = evaluateProgram(bot, enemy, arena, weapon, moduleSpec);
      assert.equal(result.ruleIndex, 0);
      assert.equal(result.action, 'attack');
    });

    it('should skip non-matching rules', () => {
      const bot = { program: [
        { condition: 'enemy_close', action: 'attack' },
        { condition: 'always', action: 'strafe' },
      ], hp: 100, maxHp: 100, energy: 100, moduleCooldown: 0, x: 0, y: 0 };
      const enemy = { hp: 100, maxHp: 100, x: 500, y: 500 };
      
      const result = evaluateProgram(bot, enemy, arena, weapon, moduleSpec);
      assert.equal(result.ruleIndex, 1);
      assert.equal(result.action, 'strafe');
    });
  });
});
