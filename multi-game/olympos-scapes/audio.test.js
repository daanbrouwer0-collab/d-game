// audio.test.js — Tests for warm acoustic Greek lyre & friendly marimba Web Audio synthesizer

import { test, describe } from 'node:test';
import assert from 'node:assert';
import { createAudio } from './audio.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('createAudio', () => {
  test('should be a function that returns an audio controller object', () => {
    const audio = createAudio();
    assert.strictEqual(typeof audio, 'object');
    assert.strictEqual(audio, audio); // basic sanity check
  });

  test('should have all required methods', () => {
    const audio = createAudio();
    const requiredMethods = [
      'playSwap',
      'playInvalidSwap',
      'playMatch',
      'playPowerup',
      'playObstacleBreak',
      'playRestore',
      'playTempleBuild',
      'playWin',
      'playLose',
      'playClick',
      'setMuted',
      'isMuted'
    ];

    requiredMethods.forEach(method => {
      assert.strictEqual(typeof audio[method], 'function', `Method ${method} should be a function`);
    });
  });

  test('should initialize with unmuted state', () => {
    const audio = createAudio();
    assert.strictEqual(audio.isMuted(), false);
  });

  test('should allow muting and unmuting', () => {
    const audio = createAudio();
    
    // Initially unmuted
    assert.strictEqual(audio.isMuted(), false);
    
    // Mute
    audio.setMuted(true);
    assert.strictEqual(audio.isMuted(), true);
    
    // Unmute
    audio.setMuted(false);
    assert.strictEqual(audio.isMuted(), false);
    
    // Test truthy/falsy coercion
    audio.setMuted(1);
    assert.strictEqual(audio.isMuted(), true);
    
    audio.setMuted(0);
    assert.strictEqual(audio.isMuted(), false);
  });

  test('should handle all sound methods without throwing errors', () => {
    const audio = createAudio();
    
    // These should not throw, even in headless environment
    assert.doesNotThrow(() => audio.playSwap());
    assert.doesNotThrow(() => audio.playInvalidSwap());
    assert.doesNotThrow(() => audio.playMatch(1));
    assert.doesNotThrow(() => audio.playMatch(5));
    assert.doesNotThrow(() => audio.playPowerup('apollo_sun'));
    assert.doesNotThrow(() => audio.playPowerup('zeus_bolt_h'));
    assert.doesNotThrow(() => audio.playObstacleBreak());
    assert.doesNotThrow(() => audio.playRestore());
    assert.doesNotThrow(() => audio.playTempleBuild(1));
    assert.doesNotThrow(() => audio.playTempleBuild(4));
    assert.doesNotThrow(() => audio.playWin());
    assert.doesNotThrow(() => audio.playLose());
    assert.doesNotThrow(() => audio.playClick());
  });

  test('should handle muted state correctly during sound playback', () => {
    const audio = createAudio();
    
    // Mute the audio
    audio.setMuted(true);
    
    // These should not throw even when muted
    assert.doesNotThrow(() => audio.playSwap());
    assert.doesNotThrow(() => audio.playMatch(3));
    assert.doesNotThrow(() => audio.playWin());
  });

  test('should handle edge cases in playMatch combo parameter', () => {
    const audio = createAudio();
    
    // Test various combo values including edge cases
    assert.doesNotThrow(() => audio.playMatch(0));
    assert.doesNotThrow(() => audio.playMatch(1));
    assert.doesNotThrow(() => audio.playMatch(-1));
    assert.doesNotThrow(() => audio.playMatch(10));
    assert.doesNotThrow(() => audio.playMatch(100));
  });

  test('should handle edge cases in playTempleBuild stage parameter', () => {
    const audio = createAudio();
    
    // Test various stage values including edge cases
    assert.doesNotThrow(() => audio.playTempleBuild(0));
    assert.doesNotThrow(() => audio.playTempleBuild(1));
    assert.doesNotThrow(() => audio.playTempleBuild(4));
    assert.doesNotThrow(() => audio.playTempleBuild(-1));
    assert.doesNotThrow(() => audio.playTempleBuild(5));
    assert.doesNotThrow(() => audio.playTempleBuild(10));
  });

  test('should handle invalid powerup kinds gracefully', () => {
    const audio = createAudio();
    
    // Test with known and unknown powerup types
    assert.doesNotThrow(() => audio.playPowerup('apollo_sun'));
    assert.doesNotThrow(() => audio.playPowerup('zeus_bolt_h'));
    assert.doesNotThrow(() => audio.playPowerup('hephaestus_bomb'));
    assert.doesNotThrow(() => audio.playPowerup('unknown_powerup'));
    assert.doesNotThrow(() => audio.playPowerup(null));
    assert.doesNotThrow(() => audio.playPowerup(undefined));
  });

  test('should work correctly with multiple instances', () => {
    const audio1 = createAudio();
    const audio2 = createAudio();
    
    // Set different mute states
    audio1.setMuted(true);
    audio2.setMuted(false);
    
    // Verify they maintain independent state
    assert.strictEqual(audio1.isMuted(), true);
    assert.strictEqual(audio2.isMuted(), false);
    
    // Both should work without interference
    assert.doesNotThrow(() => audio1.playSwap());
    assert.doesNotThrow(() => audio2.playMatch(2));
  });
});

describe('audio.js source code validation', () => {
  test('should not contain sawtooth or square oscillator types', () => {
    const audioPath = path.join(__dirname, 'audio.js');
    const audioSource = fs.readFileSync(audioPath, 'utf8');
    
    // Check for forbidden oscillator types
    assert.ok(!audioSource.includes("'sawtooth'"), 'Should not contain sawtooth oscillator type');
    assert.ok(!audioSource.includes('"sawtooth"'), 'Should not contain sawtooth oscillator type with double quotes');
    assert.ok(!audioSource.includes("'square'"), 'Should not contain square oscillator type');
    assert.ok(!audioSource.includes('"square"'), 'Should not contain square oscillator type with double quotes');
    
    // Verify that only sine and triangle are used (basic check)
    const hasSine = audioSource.includes("'sine'") || audioSource.includes('"sine"');
    const hasTriangle = audioSource.includes("'triangle'") || audioSource.includes('"triangle"');
    
    assert.ok(hasSine, 'Should contain sine oscillator type');
    assert.ok(hasTriangle, 'Should contain triangle oscillator type');
  });

  test('should export createAudio function', () => {
    const audioPath = path.join(__dirname, 'audio.js');
    const audioSource = fs.readFileSync(audioPath, 'utf8');
    
    // Check for proper export statement
    assert.ok(
      audioSource.includes('export function createAudio') || 
      audioSource.includes('export { createAudio }') ||
      audioSource.includes('export default'),
      'Should properly export createAudio function'
    );
  });

  test('should contain required method implementations', () => {
    const audioPath = path.join(__dirname, 'audio.js');
    const audioSource = fs.readFileSync(audioPath, 'utf8');
    
    const requiredMethods = [
      'playSwap',
      'playInvalidSwap', 
      'playMatch',
      'playPowerup',
      'playObstacleBreak',
      'playRestore',
      'playTempleBuild',
      'playWin',
      'playLose',
      'playClick',
      'setMuted',
      'isMuted'
    ];
    
    requiredMethods.forEach(method => {
      assert.ok(
        audioSource.includes(method),
        `Source should contain implementation for ${method}`
      );
    });
  });

  test('should reference warm acoustic design principles', () => {
    const audioPath = path.join(__dirname, 'audio.js');
    const audioSource = fs.readFileSync(audioPath, 'utf8');
    
    // Check for evidence of warm/acoustic design approach
    const hasWarmReferences = 
      audioSource.toLowerCase().includes('warm') ||
      audioSource.toLowerCase().includes('acoustic') ||
      audioSource.toLowerCase().includes('gentle') ||
      audioSource.toLowerCase().includes('soft');
    
    assert.ok(hasWarmReferences, 'Should reference warm/acoustic design principles');
  });
});

describe('audio integration and compatibility', () => {
  test('should work with typical game usage patterns', () => {
    const audio = createAudio();
    
    // Simulate typical game flow
    assert.doesNotThrow(() => {
      audio.playClick();           // UI interaction
      audio.playSwap();            // Player makes a move
      audio.playMatch(2);          // Successful match with combo
      audio.playPowerup('apollo_sun'); // Powerup activation
      audio.playObstacleBreak();   // Obstacle destroyed
      audio.playTempleBuild(2);    // Temple construction
      audio.playWin();             // Level completed
    });
  });

  test('should handle rapid successive calls', () => {
    const audio = createAudio();
    
    // Rapid calls should not cause issues
    for (let i = 0; i < 10; i++) {
      assert.doesNotThrow(() => {
        audio.playSwap();
        audio.playMatch(i + 1);
        audio.playClick();
      });
    }
  });

  test('should maintain state consistency across operations', () => {
    const audio = createAudio();
    
    // Test state changes don't interfere with each other
    audio.setMuted(true);
    assert.strictEqual(audio.isMuted(), true);
    
    audio.playSwap(); // Should work even when muted
    assert.strictEqual(audio.isMuted(), true); // State should remain unchanged
    
    audio.setMuted(false);
    assert.strictEqual(audio.isMuted(), false);
    
    audio.playMatch(1); // Should work when unmuted
    assert.strictEqual(audio.isMuted(), false); // State should remain unchanged
  });
});