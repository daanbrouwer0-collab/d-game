// audio.js — Greek lyre & match-3 Web Audio synthesizer for Olympos Scapes

export function createAudio() {
  let ctx = null;
  let muted = false;

  // Lazy initialization of AudioContext
  function initCtx() {
    if (ctx) return ctx;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  // Helper to play a simple tone
  function playTone(freq, type, duration, volume = 0.1) {
    if (muted) return;
    const c = initCtx();
    if (!c) return;

    try {
      const osc = c.createOscillator();
      const gain = c.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, c.currentTime);

      gain.gain.setValueAtTime(0, c.currentTime);
      gain.gain.linearRampToValueAtTime(volume, c.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);

      osc.connect(gain);
      gain.connect(c.destination);

      osc.start();
      osc.stop(c.currentTime + duration);
    } catch (e) {
      // Ignore audio errors
    }
  }

  return {
    playSwap() {
      // Short, high click/chime for swapping
      playTone(800, 'sine', 0.1, 0.05);
    },

    playMatch(combo = 1) {
      // Climbing pitch based on combo
      const baseFreq = 440; // A4
      // Pentatonic scale approximation: multiply freq by powers of golden ratio or specific steps
      // Simple step up for cascades
      const freq = baseFreq * Math.pow(1.2, Math.min(combo - 1, 12));
      playTone(freq, 'triangle', 0.3, 0.1);
    },

    playPowerup(kind) {
      // Resonant textures based on kind
      if (kind === 'zeus_bolt_h' || kind === 'zeus_bolt_v') {
        // Thunder/burst sound: noise-like or fast low freq
        playTone(100, 'sawtooth', 0.2, 0.2);
        setTimeout(() => playTone(80, 'square', 0.1, 0.1), 50);
      } else if (kind === 'hephaestus_bomb') {
        // Heavy boom
        playTone(60, 'sine', 0.5, 0.3);
      } else if (kind === 'apollo_sun') {
        // Bright chime
        playTone(1200, 'sine', 0.4, 0.1);
        setTimeout(() => playTone(1600, 'sine', 0.3, 0.05), 100);
      } else {
        // Default powerup sound
        playTone(600, 'square', 0.2, 0.1);
      }
    },

    playObstacleBreak() {
      // Cracking/breaking sound
      playTone(200, 'square', 0.1, 0.1);
      setTimeout(() => playTone(150, 'sawtooth', 0.1, 0.05), 50);
    },

    playWin() {
      // Warm victory chord (Major triad)
      const now = Date.now();
      playTone(440, 'triangle', 0.5, 0.1); // A4
      setTimeout(() => playTone(554, 'triangle', 0.5, 0.1), 100); // C#5
      setTimeout(() => playTone(659, 'triangle', 0.8, 0.1), 200); // E5
    },

    playLose() {
      // Descending minor scale or sad sound
      playTone(300, 'sawtooth', 0.3, 0.1);
      setTimeout(() => playTone(250, 'sawtooth', 0.4, 0.1), 150);
    },

    playRestore() {
      // Joyful Greek harp arpeggio (fast ascending)
      const scale = [440, 494, 523, 587, 659, 698, 786, 880]; // A major-ish pentatonic
      let delay = 0;
      scale.forEach(freq => {
        setTimeout(() => playTone(freq, 'sine', 0.2, 0.05), delay);
        delay += 50;
      });
    },

    playClick() {
      // UI click
      playTone(1000, 'sine', 0.05, 0.03);
    },

    playInvalidSwap() {
      // Soft low dual-tone wobble for invalid swap bounce-back
      playTone(200, 'sine', 0.15, 0.08);
      setTimeout(() => playTone(160, 'triangle', 0.12, 0.06), 60);
    },

    setMuted(value) {
      muted = !!value;
    },

    isMuted() {
      return muted;
    }
  };
}