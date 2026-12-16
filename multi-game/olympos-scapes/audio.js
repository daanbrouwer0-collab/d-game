// audio.js — Warm acoustic Greek lyre & friendly marimba Web Audio synthesizer for Olympos Scapes 2.0 (WOW Edition)
//
// Design contract: ZERO harsh sawtooth or square oscillators!
// Only warm 'sine' and 'triangle' waveforms, routed through a gentle low-pass filter (~2400 Hz)
// with soft 8ms attack and warm exponential harp decay — soft, pleasant, relaxing like Gardenscapes.

const LP_CUTOFF = 2400;      // Warm Mediterranean low-pass cutoff (Hz)
const ATTACK = 0.008;        // Soft 8ms attack for every voice
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51]; // C-major pentatonic lyre scale

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  // Lazy initialization of AudioContext + warm master low-pass filter chain.
  function initCtx() {
    if (ctx) return ctx;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = LP_CUTOFF;
      lp.Q.value = 0.5;
      master.connect(lp);
      lp.connect(ctx.destination);
    } catch (e) {
      ctx = null;
      master = null;
    }
    return ctx;
  }

  // Resume a suspended context cleanly on user gesture (never throws headless).
  function resumeCtx() {
    const c = initCtx();
    if (!c || typeof c.resume !== 'function') return c;
    try {
      if (c.state === 'suspended') {
        const p = c.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (e) { /* ignore */ }
    return c;
  }

  // Play one warm voice: oscillator -> soft attack -> exponential harp decay.
  // Optional shimmer adds a gentle harmonic overtone an octave above.
  function playVoice({ freq = 440, type = 'sine', duration = 0.3, volume = 0.1, when = 0, shimmer = false }) {
    if (muted) return;
    const c = initCtx();
    if (!c || !master) return;

    try {
      const t0 = c.currentTime + Math.max(0, when);
      const osc = c.createOscillator();
      const gain = c.createGain();

      osc.type = type === 'triangle' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);

      // Soft 8ms attack, then warm exponential harp-style decay.
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(volume, t0 + ATTACK);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + duration + 0.05);

      if (shimmer) {
        const harm = c.createOscillator();
        const hGain = c.createGain();
        harm.type = 'sine';
        harm.frequency.setValueAtTime(freq * 2, t0);
        hGain.gain.setValueAtTime(0.0001, t0);
        hGain.gain.linearRampToValueAtTime(volume * 0.35, t0 + ATTACK);
        hGain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration * 0.7);
        harm.connect(hGain);
        hGain.connect(master);
        harm.start(t0);
        harm.stop(t0 + duration + 0.05);
      }
    } catch (e) {
      // Ignore audio errors — sound is never critical.
    }
  }

  // Play a sequence of warm notes with graceful spacing.
  function playSequence(notes, opts = {}) {
    const gap = opts.gap != null ? opts.gap : 0.09;
    notes.forEach((n, i) => {
      playVoice({ ...opts, freq: n.freq, when: i * gap, duration: n.duration || opts.duration });
    });
  }

  return {
    // Gentle wooden marimba knock for tile swaps.
    playSwap() {
      resumeCtx();
      playVoice({ freq: 784, type: 'sine', duration: 0.12, volume: 0.06 });
      playVoice({ freq: 1175, type: 'triangle', duration: 0.09, volume: 0.03, when: 0.02 });
    },

    // Soft low dual-tone wobble for invalid swap bounce-back.
    playInvalidSwap() {
      resumeCtx();
      playVoice({ freq: 220, type: 'sine', duration: 0.16, volume: 0.08 });
      playVoice({ freq: 174.61, type: 'triangle', duration: 0.14, volume: 0.05, when: 0.07 });
    },

    // Climbing cheerful C-major pentatonic Greek lyre with soft harmonic shimmer.
    playMatch(combo = 1) {
      resumeCtx();
      const idx = Math.min(Math.max(0, combo - 1), PENTATONIC.length - 1);
      const freq = PENTATONIC[idx];
      playVoice({ freq, type: 'triangle', duration: 0.35, volume: 0.11, shimmer: true });
      // Sparkling top-octave overtone for cascades beyond the first combo step.
      if (combo > 1) {
        playVoice({ freq: freq * 1.5, type: 'sine', duration: 0.28, volume: 0.04, when: 0.06 });
      }
    },

    // Warm resonant textures per powerup kind.
    playPowerup(kind) {
      resumeCtx();
      if (kind === 'zeus_bolt_h' || kind === 'zeus_bolt_v') {
        // Warm rolling thunder: deep sine swell + soft triangle crackle.
        playVoice({ freq: 110, type: 'sine', duration: 0.35, volume: 0.2 });
        playVoice({ freq: 82.41, type: 'triangle', duration: 0.3, volume: 0.12, when: 0.06 });
      } else if (kind === 'hephaestus_bomb') {
        // Heavy but warm forge boom.
        playVoice({ freq: 65.41, type: 'sine', duration: 0.55, volume: 0.28 });
        playVoice({ freq: 130.81, type: 'triangle', duration: 0.3, volume: 0.08, when: 0.03 });
      } else if (kind === 'apollo_sun') {
        // Bright golden chime shimmer.
        playVoice({ freq: 1046.5, type: 'sine', duration: 0.4, volume: 0.09, shimmer: true });
        playVoice({ freq: 1318.51, type: 'triangle', duration: 0.32, volume: 0.05, when: 0.1 });
      } else {
        // Default warm resonant swell.
        playVoice({ freq: 659.25, type: 'sine', duration: 0.25, volume: 0.08, shimmer: true });
      }
    },

    // Soft wooden/terracotta marimba knock for breaking obstacles.
    playObstacleBreak() {
      resumeCtx();
      playVoice({ freq: 196, type: 'triangle', duration: 0.12, volume: 0.14 });
      playVoice({ freq: 146.83, type: 'sine', duration: 0.16, volume: 0.1, when: 0.06 });
    },

    // Joyful Greek harp arpeggio for sanctuary restoration.
    playRestore() {
      resumeCtx();
      const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
      playSequence(scale.map(freq => ({ freq })), { gap: 0.07, duration: 0.24, volume: 0.06 });
    },

    // Uplifting warm harp chord sweep that grows richer per temple stage (1..4).
    playTempleBuild(stage = 1) {
      resumeCtx();
      const s = Math.min(Math.max(1, Math.floor(stage)), 4);
      // Each stage layers richer harmony on a rising Aeolian-warm foundation.
      const chords = [
        [261.63, 329.63],                          // Stage 1: C + E (foundation)
        [261.63, 329.63, 392.0],                   // Stage 2: + G (columns)
        [261.63, 329.63, 392.0, 523.25],           // Stage 3: + C octave (roof)
        [261.63, 329.63, 392.0, 523.25, 659.25, 783.99] // Stage 4: full warm E-C-G chord sweep
      ];
      const chord = chords[s - 1];
      chord.forEach((freq, i) => {
        playVoice({ freq, type: i % 2 === 0 ? 'triangle' : 'sine', duration: 0.6 + i * 0.08, volume: 0.07, when: i * 0.12, shimmer: s >= 3 });
      });
    },

    // Warm victory harp cadence (C major rising triad with golden top note).
    playWin() {
      resumeCtx();
      const notes = [523.25, 659.25, 783.99, 1046.5];
      playSequence(notes.map(freq => ({ freq })), { gap: 0.11, duration: 0.5, volume: 0.09 });
    },

    // Gentle warm descending cadence for a loss — soft and encouraging.
    playLose() {
      resumeCtx();
      const notes = [392.0, 329.63, 293.66, 261.63];
      playSequence(notes.map(freq => ({ freq })), { gap: 0.14, duration: 0.45, volume: 0.07 });
    },

    // Soft UI click.
    playClick() {
      resumeCtx();
      playVoice({ freq: 987.77, type: 'sine', duration: 0.06, volume: 0.035 });
    },

    setMuted(value) {
      muted = !!value;
    },

    isMuted() {
      return muted;
    }
  };
}