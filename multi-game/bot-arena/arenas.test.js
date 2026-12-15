import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ARENAS, getArena, ARENA_SIZE, getTerrainEffectsAt, cloneArenaObstacles } from './arenas.js';

describe('arenas.js', () => {
  describe('ARENA_SIZE', () => {
    it('should be 600', () => {
      assert.equal(ARENA_SIZE, 600);
    });
  });

  describe('ARENAS array', () => {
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

    it('all arenas should have required properties', () => {
      ARENAS.forEach((a) => {
        assert.ok(typeof a.id === 'string');
        assert.ok(typeof a.name === 'string');
        assert.ok(typeof a.description === 'string');
        assert.ok(Array.isArray(a.obstacles));
        assert.ok(Array.isArray(a.terrains));
        assert.ok(Array.isArray(a.hazards));
        assert.ok(Array.isArray(a.spawns));
        assert.ok(Array.isArray(a.waypoints));
        assert.ok(Array.isArray(a.pickupSpawns));
      });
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

    it('all arenas should have 4-6 waypoints', () => {
      ARENAS.forEach((a) => {
        assert.ok(a.waypoints.length >= 4 && a.waypoints.length <= 6, `Arena ${a.id} has ${a.waypoints.length} waypoints`);
        a.waypoints.forEach((wp) => {
          assert.ok(typeof wp.x === 'number');
          assert.ok(typeof wp.y === 'number');
        });
      });
    });

    it('all arenas should have 2-3 pickup spawns', () => {
      ARENAS.forEach((a) => {
        assert.ok(a.pickupSpawns.length >= 2 && a.pickupSpawns.length <= 3, `Arena ${a.id} has ${a.pickupSpawns.length} pickup spawns`);
        a.pickupSpawns.forEach((ps) => {
          assert.ok(typeof ps.x === 'number');
          assert.ok(typeof ps.y === 'number');
        });
      });
    });

    it('spawns should be clear of obstacles', () => {
      ARENAS.forEach((arena) => {
        arena.spawns.forEach((spawn) => {
          arena.obstacles.forEach((obs) => {
            if (obs.r !== undefined) {
              const dist = Math.hypot(spawn.x - obs.x, spawn.y - obs.y);
              assert.ok(dist > obs.r, `Spawn ${spawn.x},${spawn.y} overlaps circular obstacle at ${obs.x},${obs.y}`);
            } else {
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

    it('waypoints should be clear of obstacles', () => {
      ARENAS.forEach((arena) => {
        arena.waypoints.forEach((wp) => {
          arena.obstacles.forEach((obs) => {
            if (obs.r !== undefined) {
              const dist = Math.hypot(wp.x - obs.x, wp.y - obs.y);
              assert.ok(dist > obs.r, `Waypoint ${wp.x},${wp.y} overlaps circular obstacle at ${obs.x},${obs.y}`);
            } else {
              const inX = wp.x >= obs.x && wp.x <= obs.x + obs.w;
              const inY = wp.y >= obs.y && wp.y <= obs.y + obs.h;
              assert.ok(!(inX && inY), `Waypoint ${wp.x},${wp.y} overlaps rectangular obstacle at ${obs.x},${obs.y}`);
            }
          });
        });
      });
    });

    it('waypoints should be clear of lava hazards', () => {
      ARENAS.forEach((arena) => {
        arena.waypoints.forEach((wp) => {
          arena.hazards.forEach((hazard) => {
            if (hazard.kind === 'lava') {
              const dist = Math.hypot(wp.x - hazard.x, wp.y - hazard.y);
              assert.ok(dist > hazard.r, `Waypoint ${wp.x},${wp.y} overlaps lava hazard at ${hazard.x},${hazard.y}`);
            }
          });
        });
      });
    });

    it('pickup spawns should be clear of obstacles', () => {
      ARENAS.forEach((arena) => {
        arena.pickupSpawns.forEach((ps) => {
          arena.obstacles.forEach((obs) => {
            if (obs.r !== undefined) {
              const dist = Math.hypot(ps.x - obs.x, ps.y - obs.y);
              assert.ok(dist > obs.r, `Pickup spawn ${ps.x},${ps.y} overlaps circular obstacle at ${obs.x},${obs.y}`);
            } else {
              const inX = ps.x >= obs.x && ps.x <= obs.x + obs.w;
              const inY = ps.y >= obs.y && ps.y <= obs.y + obs.h;
              assert.ok(!(inX && inY), `Pickup spawn ${ps.x},${ps.y} overlaps rectangular obstacle at ${obs.x},${obs.y}`);
            }
          });
        });
      });
    });

    it('pickup spawns should be clear of hazards', () => {
      ARENAS.forEach((arena) => {
        arena.pickupSpawns.forEach((ps) => {
          arena.hazards.forEach((hazard) => {
            const dist = Math.hypot(ps.x - hazard.x, ps.y - hazard.y);
            assert.ok(dist > hazard.r, `Pickup spawn ${ps.x},${ps.y} overlaps hazard at ${hazard.x},${hazard.y}`);
          });
        });
      });
    });

    it('getArena should return correct arena', () => {
      const colosseum = getArena('colosseum');
      assert.ok(colosseum);
      assert.equal(colosseum.id, 'colosseum');

      const ice = getArena('ice');
      assert.ok(ice);
      assert.equal(ice.id, 'ice');

      const invalid = getArena('invalid');
      assert.equal(invalid, null);
    });
  });

  describe('getTerrainEffectsAt', () => {
    it('should return empty effects when no terrain at position', () => {
      const arena = { terrains: [] };
      const effects = getTerrainEffectsAt(arena, 0, 0);
      assert.equal(effects.onIce, false);
      assert.equal(effects.inMud, false);
      assert.equal(effects.onBoost, false);
      assert.equal(effects.inLava, false);
      assert.equal(effects.onEnergy, false);
      assert.equal(effects.lavaDps, 0);
      assert.equal(effects.energyPerSec, 0);
    });

    it('should detect ice terrain', () => {
      const arena = { terrains: [{ kind: 'ice', shape: 'rect', x: 50, y: 50, w: 100, h: 100 }] };
      const effects = getTerrainEffectsAt(arena, 100, 100);
      assert.equal(effects.onIce, true);
    });

    it('should detect mud terrain', () => {
      const arena = { terrains: [{ kind: 'mud', shape: 'circle', x: 100, y: 100, r: 50 }] };
      const effects = getTerrainEffectsAt(arena, 120, 120);
      assert.equal(effects.inMud, true);
    });

    it('should detect boost terrain', () => {
      const arena = { terrains: [{ kind: 'boost', shape: 'rect', x: 200, y: 200, w: 100, h: 50 }] };
      const effects = getTerrainEffectsAt(arena, 250, 225);
      assert.equal(effects.onBoost, true);
    });

    it('should detect lava terrain and return dps', () => {
      const arena = { terrains: [{ kind: 'lava', shape: 'circle', x: 300, y: 300, r: 100, dps: 25 }] };
      const effects = getTerrainEffectsAt(arena, 300, 300);
      assert.equal(effects.inLava, true);
      assert.equal(effects.lavaDps, 25);
    });

    it('should detect energy terrain and return energyPerSec', () => {
      const arena = { terrains: [{ kind: 'energy', shape: 'circle', x: 400, y: 400, r: 80, energyPerSec: 15 }] };
      const effects = getTerrainEffectsAt(arena, 420, 420);
      assert.equal(effects.onEnergy, true);
      assert.equal(effects.energyPerSec, 15);
    });

    it('should handle multiple overlapping terrains', () => {
      const arena = {
        terrains: [
          { kind: 'ice', shape: 'rect', x: 0, y: 0, w: 200, h: 200 },
          { kind: 'boost', shape: 'rect', x: 100, y: 100, w: 50, h: 50 },
        ]
      };
      const effects = getTerrainEffectsAt(arena, 120, 120);
      assert.equal(effects.onIce, true);
      assert.equal(effects.onBoost, true);
    });

    it('should return false/zero for position outside all terrains', () => {
      const arena = { terrains: [{ kind: 'ice', shape: 'rect', x: 0, y: 0, w: 100, h: 100 }] };
      const effects = getTerrainEffectsAt(arena, 500, 500);
      assert.equal(effects.onIce, false);
    });

    it('should work with actual arena definitions', () => {
      const colosseum = getArena('colosseum');
      const effects = getTerrainEffectsAt(colosseum, 300, 300);
      assert.equal(effects.onBoost, true); // center boost lane

      const lava = getArena('lava');
      const lavaEffects = getTerrainEffectsAt(lava, 300, 300);
      assert.equal(lavaEffects.inLava, true);
      assert.ok(lavaEffects.lavaDps > 0);
    });
  });

  describe('terrain-specific arena checks', () => {
    it('colosseum should have 2 boost lanes and 8 obstacles', () => {
      const colosseum = getArena('colosseum');
      assert.equal(colosseum.obstacles.length, 8);
      const boosts = colosseum.terrains.filter((t) => t.kind === 'boost');
      assert.equal(boosts.length, 2);
    });

    it('lava should have central lava pit and corner pillars', () => {
      const lava = getArena('lava');
      assert.equal(lava.obstacles.length, 6);
      const lavaTerrain = lava.terrains.find((t) => t.kind === 'lava');
      assert.ok(lavaTerrain);
      assert.equal(lavaTerrain.r, 92);
      assert.equal(lavaTerrain.dps, 20);
    });

    it('neon should have labyrinth walls and 2 energy pads', () => {
      const neon = getArena('neon');
      assert.ok(neon.obstacles.length === 10);
      const energyPads = neon.terrains.filter((t) => t.kind === 'energy');
      assert.equal(energyPads.length, 2);
    });

    it('dome should have central energy ring and ice strips', () => {
      const dome = getArena('dome');
      const energyRing = dome.terrains.find((t) => t.kind === 'energy' && t.shape === 'circle');
      assert.ok(energyRing);
      assert.equal(energyRing.r, 96);
      const iceStrips = dome.terrains.filter((t) => t.kind === 'ice');
      assert.equal(iceStrips.length, 2);
    });

    it('ice should have ice sheets, rock pillars, and boost bridge', () => {
      const ice = getArena('ice');
      const iceSheets = ice.terrains.filter((t) => t.kind === 'ice');
      assert.ok(iceSheets.length >= 2);
      assert.equal(ice.obstacles.length, 8);
      const boostBridge = ice.terrains.find((t) => t.kind === 'boost');
      assert.ok(boostBridge);
    });

    it('swamp should have mud pools, steel blocks, and energy pad', () => {
      const swamp = getArena('swamp');
      const mudPools = swamp.terrains.filter((t) => t.kind === 'mud');
      assert.equal(mudPools.length, 3);
      assert.equal(swamp.obstacles.length, 8);
      const energyPad = swamp.terrains.find((t) => t.kind === 'energy');
      assert.ok(energyPad);
    });
  });

  describe('asset files exist', () => {
    it('all 6 arena floor assets should exist on disk', () => {
      const thisFile = fileURLToPath(import.meta.url);
      const assetDir = path.join(path.dirname(thisFile), 'assets');
      ARENAS.forEach((arena) => {
        const filename = path.basename(arena.floor);
        const filePath = path.join(assetDir, filename);
        assert.ok(fs.existsSync(filePath), `Arena floor asset missing: ${filePath}`);
      });
    });
  });

  describe('obstacle kinds', () => {
    it('all obstacles should have a valid kind', () => {
      const validKinds = ['cover', 'destructible', 'reflector'];
      ARENAS.forEach((arena) => {
        arena.obstacles.forEach((obs) => {
          assert.ok(obs.kind, `Obstacle at ${obs.x},${obs.y} missing kind`);
          assert.ok(validKinds.includes(obs.kind), `Obstacle at ${obs.x},${obs.y} has invalid kind: ${obs.kind}`);
        });
      });
    });

    it('destructible obstacles should have hp and maxHp', () => {
      ARENAS.forEach((arena) => {
        arena.obstacles.forEach((obs) => {
          if (obs.kind === 'destructible') {
            assert.equal(typeof obs.hp, 'number', `Destructible obstacle at ${obs.x},${obs.y} missing hp`);
            assert.equal(typeof obs.maxHp, 'number', `Destructible obstacle at ${obs.x},${obs.y} missing maxHp`);
            assert.ok(obs.hp > 0, `Destructible obstacle at ${obs.x},${obs.y} has invalid hp: ${obs.hp}`);
            assert.ok(obs.maxHp > 0, `Destructible obstacle at ${obs.x},${obs.y} has invalid maxHp: ${obs.maxHp}`);
            assert.equal(obs.hp, obs.maxHp, `Destructible obstacle at ${obs.x},${obs.y} hp should equal maxHp`);
          }
        });
      });
    });

    it('each arena should have at least one destructible or reflector', () => {
      ARENAS.forEach((arena) => {
        const hasTactical = arena.obstacles.some(obs => obs.kind === 'destructible' || obs.kind === 'reflector');
        assert.ok(hasTactical, `Arena ${arena.id} should have at least one destructible or reflector obstacle`);
      });
    });

    it('colosseum should have 4 cover and 4 destructible', () => {
      const colosseum = getArena('colosseum');
      const covers = colosseum.obstacles.filter(obs => obs.kind === 'cover');
      const destructibles = colosseum.obstacles.filter(obs => obs.kind === 'destructible');
      assert.equal(covers.length, 4);
      assert.equal(destructibles.length, 4);
    });

    it('lava should have 4 cover and 2 destructible', () => {
      const lava = getArena('lava');
      const covers = lava.obstacles.filter(obs => obs.kind === 'cover');
      const destructibles = lava.obstacles.filter(obs => obs.kind === 'destructible');
      assert.equal(covers.length, 4);
      assert.equal(destructibles.length, 2);
    });

    it('neon should have 6 cover and 4 reflector', () => {
      const neon = getArena('neon');
      const covers = neon.obstacles.filter(obs => obs.kind === 'cover');
      const reflectors = neon.obstacles.filter(obs => obs.kind === 'reflector');
      assert.equal(covers.length, 6);
      assert.equal(reflectors.length, 4);
    });

    it('dome should have 4 cover and 2 reflector', () => {
      const dome = getArena('dome');
      const covers = dome.obstacles.filter(obs => obs.kind === 'cover');
      const reflectors = dome.obstacles.filter(obs => obs.kind === 'reflector');
      assert.equal(covers.length, 4);
      assert.equal(reflectors.length, 2);
    });

    it('ice should have 4 cover and 4 destructible', () => {
      const ice = getArena('ice');
      const covers = ice.obstacles.filter(obs => obs.kind === 'cover');
      const destructibles = ice.obstacles.filter(obs => obs.kind === 'destructible');
      assert.equal(covers.length, 4);
      assert.equal(destructibles.length, 4);
    });

    it('swamp should have 4 cover and 4 destructible', () => {
      const swamp = getArena('swamp');
      const covers = swamp.obstacles.filter(obs => obs.kind === 'cover');
      const destructibles = swamp.obstacles.filter(obs => obs.kind === 'destructible');
      assert.equal(covers.length, 4);
      assert.equal(destructibles.length, 4);
    });
  });

  describe('supplySpawns', () => {
    it('all arenas should have 2-3 supply spawns', () => {
      ARENAS.forEach((arena) => {
        assert.ok(Array.isArray(arena.supplySpawns), `Arena ${arena.id} missing supplySpawns`);
        assert.ok(arena.supplySpawns.length >= 2 && arena.supplySpawns.length <= 3, 
          `Arena ${arena.id} has ${arena.supplySpawns.length} supply spawns (should be 2-3)`);
      });
    });

    it('supply spawns should have valid coordinates', () => {
      ARENAS.forEach((arena) => {
        arena.supplySpawns.forEach((ss, idx) => {
          assert.equal(typeof ss.x, 'number', `Arena ${arena.id} supply spawn ${idx} missing x`);
          assert.equal(typeof ss.y, 'number', `Arena ${arena.id} supply spawn ${idx} missing y`);
          assert.ok(ss.x >= 0 && ss.x <= ARENA_SIZE, `Arena ${arena.id} supply spawn ${idx} x out of bounds: ${ss.x}`);
          assert.ok(ss.y >= 0 && ss.y <= ARENA_SIZE, `Arena ${arena.id} supply spawn ${idx} y out of bounds: ${ss.y}`);
        });
      });
    });

    it('supply spawns should be clear of obstacles', () => {
      ARENAS.forEach((arena) => {
        arena.supplySpawns.forEach((ss) => {
          arena.obstacles.forEach((obs) => {
            if (obs.r !== undefined) {
              // Circular obstacle
              const dist = Math.hypot(ss.x - obs.x, ss.y - obs.y);
              assert.ok(dist > obs.r, 
                `Supply spawn ${ss.x},${ss.y} in arena ${arena.id} overlaps circular obstacle at ${obs.x},${obs.y}`);
            } else {
              // Rectangular obstacle
              const inX = ss.x >= obs.x && ss.x <= obs.x + obs.w;
              const inY = ss.y >= obs.y && ss.y <= obs.y + obs.h;
              assert.ok(!(inX && inY), 
                `Supply spawn ${ss.x},${ss.y} in arena ${arena.id} overlaps rectangular obstacle at ${obs.x},${obs.y}`);
            }
          });
        });
      });
    });

    it('supply spawns should be clear of lava hazards', () => {
      ARENAS.forEach((arena) => {
        arena.supplySpawns.forEach((ss) => {
          arena.hazards.forEach((hazard) => {
            if (hazard.kind === 'lava') {
              const dist = Math.hypot(ss.x - hazard.x, ss.y - hazard.y);
              assert.ok(dist > hazard.r, 
                `Supply spawn ${ss.x},${ss.y} in arena ${arena.id} overlaps lava hazard at ${hazard.x},${hazard.y}`);
            }
          });
        });
      });
    });

    it('supply spawns should be clear of all hazards', () => {
      ARENAS.forEach((arena) => {
        arena.supplySpawns.forEach((ss) => {
          arena.hazards.forEach((hazard) => {
            const dist = Math.hypot(ss.x - hazard.x, ss.y - hazard.y);
            assert.ok(dist > hazard.r, 
              `Supply spawn ${ss.x},${ss.y} in arena ${arena.id} overlaps hazard at ${hazard.x},${hazard.y}`);
          });
        });
      });
    });
  });

  describe('cloneArenaObstacles', () => {
    it('should return empty array for null/undefined input', () => {
      assert.deepEqual(cloneArenaObstacles(null), []);
      assert.deepEqual(cloneArenaObstacles(undefined), []);
      assert.deepEqual(cloneArenaObstacles({}), []);
    });

    it('should clone obstacles with default kind cover', () => {
      const arena = {
        obstacles: [
          { x: 100, y: 100, r: 30 },
          { x: 200, y: 200, w: 50, h: 50 },
        ]
      };
      const cloned = cloneArenaObstacles(arena);
      assert.equal(cloned.length, 2);
      assert.equal(cloned[0].kind, 'cover');
      assert.equal(cloned[1].kind, 'cover');
    });

    it('should preserve existing kind', () => {
      const arena = {
        obstacles: [
          { x: 100, y: 100, r: 30, kind: 'reflector' },
          { x: 200, y: 200, w: 50, h: 50, kind: 'destructible', hp: 70, maxHp: 70 },
        ]
      };
      const cloned = cloneArenaObstacles(arena);
      assert.equal(cloned[0].kind, 'reflector');
      assert.equal(cloned[1].kind, 'destructible');
      assert.equal(cloned[1].hp, 70);
      assert.equal(cloned[1].maxHp, 70);
    });

    it('should set destroyed flag for destructible obstacles', () => {
      const arena = {
        obstacles: [
          { x: 100, y: 100, r: 30, kind: 'destructible', hp: 70, maxHp: 70 },
        ]
      };
      const cloned = cloneArenaObstacles(arena);
      assert.equal(cloned[0].kind, 'destructible');
      assert.equal(cloned[0].destroyed, false);
    });

    it('should create deep copies', () => {
      const arena = {
        obstacles: [
          { x: 100, y: 100, r: 30, kind: 'cover' },
        ]
      };
      const cloned = cloneArenaObstacles(arena);
      assert.notEqual(cloned[0], arena.obstacles[0]);
      assert.deepEqual(cloned[0], { ...arena.obstacles[0], kind: 'cover' });
    });

    it('should work with all real arenas', () => {
      ARENAS.forEach((arena) => {
        const cloned = cloneArenaObstacles(arena);
        assert.equal(cloned.length, arena.obstacles.length);
        
        cloned.forEach((obs, idx) => {
          assert.ok(obs.kind, `Cloned obstacle ${idx} in arena ${arena.id} missing kind`);
          
          if (obs.kind === 'destructible') {
            assert.equal(typeof obs.hp, 'number');
            assert.equal(typeof obs.maxHp, 'number');
            assert.equal(obs.destroyed, false);
          }
        });
      });
    });
  });
});