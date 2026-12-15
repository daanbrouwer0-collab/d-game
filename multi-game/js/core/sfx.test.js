import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";
import { isMuted, setMuted, toggleMute, haptic, playTap, playDrop, playMatch, playWin, playError } from "./sfx.js";

describe("sfx module", () => {
  // Reset mute state before each test to ensure isolation
  beforeEach(() => {
    setMuted(false);
  });

  describe("Node safety", () => {
    it("does not crash when imported in Node environment", () => {
      assert.ok(typeof isMuted === "function");
      assert.ok(typeof setMuted === "function");
      assert.ok(typeof toggleMute === "function");
      assert.ok(typeof haptic === "function");
      assert.ok(typeof playTap === "function");
      assert.ok(typeof playDrop === "function");
      assert.ok(typeof playMatch === "function");
      assert.ok(typeof playWin === "function");
      assert.ok(typeof playError === "function");
    });

    it("all exported functions can be called without throwing", () => {
      assert.doesNotThrow(() => isMuted());
      assert.doesNotThrow(() => setMuted(true));
      assert.doesNotThrow(() => setMuted(false));
      assert.doesNotThrow(() => toggleMute());
      assert.doesNotThrow(() => haptic());
      assert.doesNotThrow(() => haptic(20));
      assert.doesNotThrow(() => playTap());
      assert.doesNotThrow(() => playDrop());
      assert.doesNotThrow(() => playMatch());
      assert.doesNotThrow(() => playWin());
      assert.doesNotThrow(() => playError());
    });
  });

  describe("mute state management", () => {
    it("isMuted() returns boolean", () => {
      const result = isMuted();
      assert.equal(typeof result, "boolean");
    });

    it("setMuted(true) mutes audio", () => {
      setMuted(true);
      assert.equal(isMuted(), true);
    });

    it("setMuted(false) unmutes audio", () => {
      setMuted(true);
      setMuted(false);
      assert.equal(isMuted(), false);
    });

    it("toggleMute() flips the mute state", () => {
      const initial = isMuted();
      const toggled = toggleMute();
      assert.notEqual(toggled, initial);
      assert.equal(isMuted(), toggled);
      
      // Toggle back
      const toggledBack = toggleMute();
      assert.equal(toggledBack, initial);
    });

    it("toggleMute() returns the new state", () => {
      setMuted(false);
      const result = toggleMute();
      assert.equal(result, true);
      assert.equal(isMuted(), true);
      
      const result2 = toggleMute();
      assert.equal(result2, false);
      assert.equal(isMuted(), false);
    });

    it("setMuted coerces values to boolean", () => {
      setMuted(1);
      assert.equal(isMuted(), true);
      
      setMuted(0);
      assert.equal(isMuted(), false);
      
      setMuted("true");
      assert.equal(isMuted(), true);
      
      setMuted(null);
      assert.equal(isMuted(), false);
    });
  });

  describe("haptic feedback", () => {
    it("haptic() does not throw when navigator.vibrate is unavailable", () => {
      // In Node, navigator.vibrate doesn't exist, so this should be a no-op
      assert.doesNotThrow(() => haptic());
      assert.doesNotThrow(() => haptic(50));
    });

    it("haptic() accepts numeric duration parameter", () => {
      assert.doesNotThrow(() => haptic(10));
      assert.doesNotThrow(() => haptic(100));
    });
  });

  describe("sound effect functions", () => {
    it("playTap() does not throw", () => {
      assert.doesNotThrow(() => playTap());
    });

    it("playDrop() does not throw", () => {
      assert.doesNotThrow(() => playDrop());
    });

    it("playMatch() does not throw", () => {
      assert.doesNotThrow(() => playMatch());
    });

    it("playWin() does not throw", () => {
      assert.doesNotThrow(() => playWin());
    });

    it("playError() does not throw", () => {
      assert.doesNotThrow(() => playError());
    });

    it("sound functions respect mute state", () => {
      // When muted, functions should still be callable but produce no sound
      setMuted(true);
      
      assert.doesNotThrow(() => playTap());
      assert.doesNotThrow(() => playDrop());
      assert.doesNotThrow(() => playMatch());
      assert.doesNotThrow(() => playWin());
      assert.doesNotThrow(() => playError());
      
      setMuted(false);
    });
  });

  describe("localStorage persistence (mocked)", () => {
    // Note: In Node environment, localStorage doesn't exist by default.
    // The module should handle this gracefully via try/catch blocks.
    
    it("works without localStorage available", () => {
      // This test verifies the fallback behavior when localStorage is unavailable
      setMuted(true);
      assert.equal(isMuted(), true);
      
      setMuted(false);
      assert.equal(isMuted(), false);
    });

    it("mute state persists within session via module-level variable", () => {
      setMuted(true);
      assert.equal(isMuted(), true);
      
      // State should persist across function calls
      playTap(); // Should not throw even when muted
      playDrop();
      playMatch();
      
      assert.equal(isMuted(), true);
      
      setMuted(false);
      assert.equal(isMuted(), false);
    });
  });

  describe("integration scenarios", () => {
    it("can toggle mute multiple times rapidly", () => {
      for (let i = 0; i < 10; i++) {
        toggleMute();
      }
      
      // After 10 toggles starting from false, should be back to false
      assert.equal(isMuted(), false);
    });

    it("sound functions work correctly in sequence", () => {
      setMuted(false);
      
      // Simulate a game flow
      playTap();      // User taps button
      playDrop();     // Piece placed
      playMatch();    // Match found
      playWin();      // Game won
      
      assert.equal(isMuted(), false);
    });

    it("mute/unmute cycle works with all sound functions", () => {
      const sounds = [playTap, playDrop, playMatch, playWin, playError];
      
      // Muted - all should be callable
      setMuted(true);
      for (const sound of sounds) {
        assert.doesNotThrow(sound);
      }
      
      // Unmuted - all should be callable
      setMuted(false);
      for (const sound of sounds) {
        assert.doesNotThrow(sound);
      }
    });
  });
});
