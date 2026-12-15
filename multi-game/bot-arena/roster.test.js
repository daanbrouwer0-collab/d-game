// multi-game/bot-arena/roster.test.js — Unit tests for roster management

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ROSTER_STORAGE_KEY,
  createStarterBots,
  loadRoster,
  saveRoster,
  upsertBot,
  duplicateBot,
  deleteBot,
  resetRoster,
} from './roster.js';

describe('roster.js', () => {
  describe('ROSTER_STORAGE_KEY', () => {
    it('should be a valid localStorage key string', () => {
      assert.equal(typeof ROSTER_STORAGE_KEY, 'string');
      assert.ok(ROSTER_STORAGE_KEY.includes('bot-arena'));
      assert.ok(ROSTER_STORAGE_KEY.startsWith('dgame.'));
    });
  });

  describe('createStarterBots()', () => {
    it('should return exactly 4 bots', () => {
      const bots = createStarterBots();
      assert.equal(bots.length, 4);
    });

    it('should have distinct bot IDs', () => {
      const bots = createStarterBots();
      const ids = bots.map((b) => b.id);
      const uniqueIds = new Set(ids);
      assert.equal(uniqueIds.size, 4);
    });

    it('should have distinct accent colors', () => {
      const bots = createStarterBots();
      const colors = bots.map((b) => b.accentColor);
      const uniqueColors = new Set(colors);
      assert.equal(uniqueColors.size, 4);
    });

    it('should use all 4 chassis types', () => {
      const bots = createStarterBots();
      const chassisTypes = new Set(bots.map((b) => b.chassis));
      assert.deepEqual(chassisTypes, new Set(['scout', 'tank', 'sniper', 'striker']));
    });

    it('should use all 4 weapon types', () => {
      const bots = createStarterBots();
      const weaponTypes = new Set(bots.map((b) => b.weapon));
      assert.deepEqual(weaponTypes, new Set(['plasma', 'rocket', 'railgun', 'sawblade']));
    });

    it('should use all 4 module types', () => {
      const bots = createStarterBots();
      const moduleTypes = new Set(bots.map((b) => b.module));
      assert.deepEqual(moduleTypes, new Set(['turbo', 'shield', 'emp', 'repair']));
    });

    it('should have Volt-Scout with correct config', () => {
      const bots = createStarterBots();
      const volt = bots.find((b) => b.id === 'volt-scout');
      assert.ok(volt);
      assert.equal(volt.name, 'Volt-Scout');
      assert.equal(volt.chassis, 'scout');
      assert.equal(volt.weapon, 'plasma');
      assert.equal(volt.module, 'turbo');
    });

    it('should have IJzer-Tank with correct config', () => {
      const bots = createStarterBots();
      const tank = bots.find((b) => b.id === 'ijzer-tank');
      assert.ok(tank);
      assert.equal(tank.name, 'IJzer-Tank');
      assert.equal(tank.chassis, 'tank');
      assert.equal(tank.weapon, 'rocket');
      assert.equal(tank.module, 'shield');
    });

    it('should have Schaduw-Sniper with correct config', () => {
      const bots = createStarterBots();
      const sniper = bots.find((b) => b.id === 'schaduw-sniper');
      assert.ok(sniper);
      assert.equal(sniper.name, 'Schaduw-Sniper');
      assert.equal(sniper.chassis, 'sniper');
      assert.equal(sniper.weapon, 'railgun');
      assert.equal(sniper.module, 'emp');
    });

    it('should have Vuur-Striker with correct config', () => {
      const bots = createStarterBots();
      const striker = bots.find((b) => b.id === 'vuur-striker');
      assert.ok(striker);
      assert.equal(striker.name, 'Vuur-Striker');
      assert.equal(striker.chassis, 'striker');
      assert.equal(striker.weapon, 'sawblade');
      assert.equal(striker.module, 'repair');
    });

    it('should have 4-rule programs for each bot', () => {
      const bots = createStarterBots();
      bots.forEach((bot) => {
        assert.ok(Array.isArray(bot.program));
        assert.equal(bot.program.length, 4);
        bot.program.forEach((rule) => {
          assert.ok(typeof rule.condition === 'string');
          assert.ok(typeof rule.action === 'string');
        });
      });
    });

    it('should have all required fields on each bot', () => {
      const bots = createStarterBots();
      bots.forEach((bot) => {
        assert.ok(typeof bot.id === 'string');
        assert.ok(typeof bot.name === 'string');
        assert.ok(typeof bot.chassis === 'string');
        assert.ok(typeof bot.weapon === 'string');
        assert.ok(typeof bot.module === 'string');
        assert.ok(typeof bot.accentColor === 'string');
        assert.ok(Array.isArray(bot.program));
      });
    });
  });

  describe('loadRoster() with mock storage', () => {
    it('should return starter bots when storage is undefined', () => {
      const bots = loadRoster(undefined);
      assert.equal(bots.length, 4);
      assert.ok(bots[0].id === 'volt-scout');
    });

    it('should return starter bots when storage has no data', () => {
      const mockStorage = {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      };
      const bots = loadRoster(mockStorage);
      assert.equal(bots.length, 4);
    });

    it('should load valid roster from storage', () => {
      const testBots = [
        { id: 'test-1', name: 'Test Bot 1', chassis: 'scout', weapon: 'plasma', module: 'turbo' },
        { id: 'test-2', name: 'Test Bot 2', chassis: 'tank', weapon: 'rocket', module: 'shield' },
      ];
      const mockStorage = {
        getItem: (key) => (key === ROSTER_STORAGE_KEY ? JSON.stringify(testBots) : null),
        setItem: () => {},
        removeItem: () => {},
      };
      const bots = loadRoster(mockStorage);
      assert.equal(bots.length, 2);
      assert.equal(bots[0].id, 'test-1');
    });

    it('should return starter bots when storage has invalid JSON', () => {
      const mockStorage = {
        getItem: () => '{invalid json}',
        setItem: () => {},
        removeItem: () => {},
      };
      const bots = loadRoster(mockStorage);
      assert.equal(bots.length, 4); // Falls back to starters
    });

    it('should return starter bots when storage has empty array', () => {
      const mockStorage = {
        getItem: () => '[]',
        setItem: () => {},
        removeItem: () => {},
      };
      const bots = loadRoster(mockStorage);
      assert.equal(bots.length, 4); // Falls back to starters
    });

    it('should return starter bots when storage has invalid bot structure', () => {
      const mockStorage = {
        getItem: () => JSON.stringify([{ id: 'test', name: 'Test' }]), // Missing fields
        setItem: () => {},
        removeItem: () => {},
      };
      const bots = loadRoster(mockStorage);
      assert.equal(bots.length, 4); // Falls back to starters
    });

    it('should handle storage that throws on getItem', () => {
      const mockStorage = {
        getItem: () => {
          throw new Error('Storage error');
        },
        setItem: () => {},
        removeItem: () => {},
      };
      const bots = loadRoster(mockStorage);
      assert.equal(bots.length, 4); // Falls back to starters
    });
  });

  describe('saveRoster() with mock storage', () => {
    it('should return false when storage is undefined', () => {
      const result = saveRoster([], undefined);
      assert.equal(result, false);
    });

    it('should save valid roster to storage', () => {
      let savedData = null;
      const mockStorage = {
        getItem: () => null,
        setItem: (key, value) => {
          if (key === ROSTER_STORAGE_KEY) savedData = value;
        },
        removeItem: () => {},
      };
      
      const bots = createStarterBots();
      const result = saveRoster(bots, mockStorage);
      
      assert.equal(result, true);
      assert.ok(savedData);
      const parsed = JSON.parse(savedData);
      assert.equal(parsed.length, 4);
    });

    it('should handle storage that throws on setItem', () => {
      const mockStorage = {
        getItem: () => null,
        setItem: () => {
          throw new Error('Storage full');
        },
        removeItem: () => {},
      };
      
      const result = saveRoster(createStarterBots(), mockStorage);
      assert.equal(result, false);
    });
  });

  describe('upsertBot()', () => {
    it('should insert new bot when ID does not exist', () => {
      const bots = createStarterBots();
      const newBot = { id: 'new-bot', name: 'New Bot', chassis: 'scout', weapon: 'plasma', module: 'turbo' };
      
      const updated = upsertBot(bots, newBot);
      
      assert.equal(updated.length, 5);
      assert.ok(updated.some((b) => b.id === 'new-bot'));
    });

    it('should update existing bot when ID exists', () => {
      const bots = createStarterBots();
      const updatedBot = { ...bots[0], name: 'Updated Name' };
      
      const result = upsertBot(bots, updatedBot);
      
      assert.equal(result.length, 4);
      assert.equal(result[0].name, 'Updated Name');
    });

    it('should not mutate original array', () => {
      const bots = createStarterBots();
      const newBot = { id: 'test', name: 'Test', chassis: 'scout', weapon: 'plasma', module: 'turbo' };
      
      upsertBot(bots, newBot);
      
      assert.equal(bots.length, 4); // Original unchanged
    });

    it('should return copy when bot has no ID', () => {
      const bots = createStarterBots();
      const invalidBot = { name: 'No ID Bot' };
      
      const result = upsertBot(bots, invalidBot);
      
      assert.equal(result.length, 4); // Unchanged
      assert.notEqual(result, bots); // But it's a copy
    });

    it('should handle null bot gracefully', () => {
      const bots = createStarterBots();
      const result = upsertBot(bots, null);
      
      assert.equal(result.length, 4);
      assert.notEqual(result, bots);
    });
  });

  describe('duplicateBot()', () => {
    it('should duplicate existing bot with new ID', () => {
      const bots = createStarterBots();
      const result = duplicateBot(bots, 'volt-scout');
      
      assert.ok(result);
      assert.equal(result.length, 5);
      
      const original = result.find((b) => b.id === 'volt-scout');
      const duplicate = result.find((b) => b.id === 'volt-scout-copy');
      
      assert.ok(original);
      assert.ok(duplicate);
      assert.equal(duplicate.name, 'Volt-Scout (Kopie)');
      assert.equal(duplicate.chassis, original.chassis);
    });

    it('should generate unique ID when duplicate exists', () => {
      let bots = createStarterBots();
      bots = duplicateBot(bots, 'volt-scout'); // First duplicate
      const result = duplicateBot(bots, 'volt-scout'); // Second duplicate
      
      assert.ok(result);
      assert.equal(result.length, 6);
      
      const ids = result.map((b) => b.id);
      const uniqueIds = new Set(ids);
      assert.equal(uniqueIds.size, 6);
    });

    it('should return null when bot ID not found', () => {
      const bots = createStarterBots();
      const result = duplicateBot(bots, 'nonexistent');
      
      assert.equal(result, null);
    });

    it('should not mutate original array', () => {
      const bots = createStarterBots();
      duplicateBot(bots, 'volt-scout');
      
      assert.equal(bots.length, 4); // Original unchanged
    });
  });

  describe('deleteBot()', () => {
    it('should delete existing bot', () => {
      const bots = createStarterBots();
      const result = deleteBot(bots, 'volt-scout');
      
      assert.ok(result);
      assert.equal(result.length, 3);
      assert.ok(!result.some((b) => b.id === 'volt-scout'));
    });

    it('should prevent deletion below 2 bots', () => {
      const twoBots = [
        { id: 'bot-1', name: 'Bot 1', chassis: 'scout', weapon: 'plasma', module: 'turbo' },
        { id: 'bot-2', name: 'Bot 2', chassis: 'tank', weapon: 'rocket', module: 'shield' },
      ];
      
      const result = deleteBot(twoBots, 'bot-1');
      
      assert.equal(result, null); // Deletion prevented
    });

    it('should return unchanged array when bot not found', () => {
      const bots = createStarterBots();
      const result = deleteBot(bots, 'nonexistent');
      
      assert.ok(result);
      assert.equal(result.length, 4);
    });

    it('should not mutate original array', () => {
      const bots = createStarterBots();
      deleteBot(bots, 'volt-scout');
      
      assert.equal(bots.length, 4); // Original unchanged
    });

    it('should allow deletion when more than 2 bots exist', () => {
      const threeBots = [
        { id: 'bot-1', name: 'Bot 1', chassis: 'scout', weapon: 'plasma', module: 'turbo' },
        { id: 'bot-2', name: 'Bot 2', chassis: 'tank', weapon: 'rocket', module: 'shield' },
        { id: 'bot-3', name: 'Bot 3', chassis: 'sniper', weapon: 'railgun', module: 'emp' },
      ];
      
      const result = deleteBot(threeBots, 'bot-1');
      
      assert.ok(result);
      assert.equal(result.length, 2);
    });
  });

  describe('resetRoster() with mock storage', () => {
    it('should return starter bots and clear storage', () => {
      let removedKey = null;
      const mockStorage = {
        getItem: () => JSON.stringify([{ id: 'custom' }]),
        setItem: () => {},
        removeItem: (key) => {
          removedKey = key;
        },
      };
      
      const result = resetRoster(mockStorage);
      
      assert.equal(result.length, 4);
      assert.equal(removedKey, ROSTER_STORAGE_KEY);
    });

    it('should handle storage that throws on removeItem', () => {
      const mockStorage = {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {
          throw new Error('Remove error');
        },
      };
      
      const result = resetRoster(mockStorage);
      
      assert.equal(result.length, 4); // Still returns starters
    });

    it('should work when storage is undefined', () => {
      const result = resetRoster(undefined);
      
      assert.equal(result.length, 4);
    });
  });

  describe('Node.js safety (no localStorage)', () => {
    it('should not crash when globalThis.localStorage is undefined', () => {
      // In Node test environment, localStorage is undefined by default
      const bots = loadRoster();
      assert.equal(bots.length, 4);
      
      const saved = saveRoster(bots);
      assert.equal(saved, false);
      
      const reset = resetRoster();
      assert.equal(reset.length, 4);
    });

    it('should handle missing localStorage gracefully in all functions', () => {
      // These should all work without throwing
      const bots = createStarterBots();
      assert.ok(bots.length > 0);
      
      const updated = upsertBot(bots, { id: 'test' });
      assert.ok(Array.isArray(updated));
      
      const duplicated = duplicateBot(bots, bots[0].id);
      assert.ok(duplicated);
      
      const deleted = deleteBot(bots, bots[0].id);
      assert.ok(deleted);
    });
  });

  describe('Integration: full roster lifecycle', () => {
    it('should support complete create-load-modify-save-delete cycle', () => {
      let storageData = null;
      const mockStorage = {
        getItem: (key) => (key === ROSTER_STORAGE_KEY ? storageData : null),
        setItem: (key, value) => {
          if (key === ROSTER_STORAGE_KEY) storageData = value;
        },
        removeItem: (key) => {
          if (key === ROSTER_STORAGE_KEY) storageData = null;
        },
      };

      // 1. Load initial roster (should be starters)
      let bots = loadRoster(mockStorage);
      assert.equal(bots.length, 4);

      // 2. Save to storage
      saveRoster(bots, mockStorage);
      assert.ok(storageData);

      // 3. Add new bot
      const newBot = { id: 'custom-bot', name: 'Mijn Bot', chassis: 'striker', weapon: 'sawblade', module: 'repair' };
      bots = upsertBot(bots, newBot);
      assert.equal(bots.length, 5);

      // 4. Save again
      saveRoster(bots, mockStorage);

      // 5. Load from storage
      const loaded = loadRoster(mockStorage);
      assert.equal(loaded.length, 5);
      assert.ok(loaded.some((b) => b.id === 'custom-bot'));

      // 6. Duplicate a bot
      const duplicated = duplicateBot(loaded, 'volt-scout');
      assert.ok(duplicated);
      assert.equal(duplicated.length, 6);

      // 7. Delete custom bot
      const afterDelete = deleteBot(duplicated, 'custom-bot');
      assert.ok(afterDelete);
      assert.equal(afterDelete.length, 5);

      // 8. Reset to starters
      const reset = resetRoster(mockStorage);
      assert.equal(reset.length, 4);
      assert.equal(storageData, null);
    });
  });
});
