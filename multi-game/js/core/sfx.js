/**
 * Shared Web Audio SFX and Haptics helper for D-Game.
 * Safe to run in both Node.js (no-op) and mobile browsers.
 */

const STORAGE_KEY = "dgame.sfx.muted";

/** @type {boolean} */
let _isMuted = false;

/** @type {AudioContext | null} */
let _audioCtx = null;

/**
 * Safely read mute state from localStorage or fallback to memory.
 * @returns {boolean}
 */
function loadMuteState() {
  try {
    if (typeof localStorage !== "undefined" && localStorage.getItem) {
      const val = localStorage.getItem(STORAGE_KEY);
      if (val !== null) {
        return val === "true";
      }
    }
  } catch {
    // Ignore errors in Node or restricted environments
  }
  return _isMuted;
}

/**
 * Safely write mute state to localStorage.
 * @param {boolean} muted
 */
function saveMuteState(muted) {
  try {
    if (typeof localStorage !== "undefined" && localStorage.setItem) {
      localStorage.setItem(STORAGE_KEY, String(muted));
    }
  } catch {
    // Ignore errors in Node or restricted environments
  }
}

// Initialize mute state on load
_isMuted = loadMuteState();

/**
 * Get the current AudioContext, lazily initializing it if needed.
 * @returns {AudioContext | null}
 */
function getAudioContext() {
  if (_isMuted) return null;
  
  try {
    if (!_audioCtx) {
      const AudioContextClass = typeof window !== "undefined" 
        ? (window.AudioContext || window.webkitAudioContext) 
        : null;
      
      if (!AudioContextClass) return null;
      
      _audioCtx = new AudioContextClass();
    }
    
    // Resume context if suspended (required by some mobile browsers after user gesture)
    if (_audioCtx.state === "suspended") {
      _audioCtx.resume().catch(() => {});
    }
    
    return _audioCtx;
  } catch {
    return null;
  }
}

/**
 * Play a simple tone using Web Audio API.
 * @param {number} frequency - Frequency in Hz
 * @param {string} type - Oscillator type ('sine', 'square', 'triangle', 'sawtooth')
 * @param {number} duration - Duration in seconds (max 0.25s)
 * @param {number} volume - Volume level (0.0 to 1.0)
 */
function playTone(frequency, type = "sine", duration = 0.1, volume = 0.3) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.type = type;
    oscillator.frequency.value = frequency;

    // Smooth envelope: quick attack, exponential decay
    const now = ctx.currentTime;
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(volume, now + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.start(now);
    oscillator.stop(now + duration);
  } catch {
    // Ignore audio errors
  }
}

/**
 * Check if sound effects are currently muted.
 * @returns {boolean}
 */
export function isMuted() {
  return _isMuted;
}

/**
 * Set the mute state explicitly.
 * @param {boolean} muted
 */
export function setMuted(muted) {
  _isMuted = Boolean(muted);
  saveMuteState(_isMuted);
}

/**
 * Toggle the mute state.
 * @returns {boolean} The new mute state
 */
export function toggleMute() {
  setMuted(!_isMuted);
  return _isMuted;
}

/**
 * Trigger haptic feedback if available (mobile devices).
 * @param {number} ms - Vibration duration in milliseconds (default: 12)
 */
export function haptic(ms = 12) {
  try {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignore haptic errors
  }
}

/**
 * Play a crisp tap sound (UI interaction).
 */
export function playTap() {
  if (_isMuted) return;
  playTone(800, "sine", 0.05, 0.2);
  haptic(8);
}

/**
 * Play a drop/place sound (game piece placement).
 */
export function playDrop() {
  if (_isMuted) return;
  playTone(400, "triangle", 0.15, 0.25);
  haptic(12);
}

/**
 * Play a match/clear sound (successful combination).
 */
export function playMatch() {
  if (_isMuted) return;
  // Quick ascending arpeggio
  playTone(523, "sine", 0.08, 0.2); // C5
  setTimeout(() => playTone(659, "sine", 0.08, 0.2), 50); // E5
  setTimeout(() => playTone(784, "sine", 0.12, 0.25), 100); // G5
  haptic(15);
}

/**
 * Play a victory fanfare (game won).
 */
export function playWin() {
  if (_isMuted) return;
  // Triumphant ascending sequence
  playTone(523, "square", 0.1, 0.15); // C5
  setTimeout(() => playTone(659, "square", 0.1, 0.15), 80); // E5
  setTimeout(() => playTone(784, "square", 0.1, 0.2), 160); // G5
  setTimeout(() => playTone(1047, "square", 0.2, 0.25), 240); // C6
  haptic([20, 30, 20, 30, 50]);
}

/**
 * Play an error/invalid move sound.
 */
export function playError() {
  if (_isMuted) return;
  // Low descending buzz
  playTone(200, "sawtooth", 0.15, 0.2);
  setTimeout(() => playTone(150, "sawtooth", 0.15, 0.15), 80);
  haptic([30, 20, 30]);
}
