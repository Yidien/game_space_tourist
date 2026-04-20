/**
 * AudioManager — Web Audio API wrapper for game sound effects.
 *
 * Inspired by OpusGameLabs/game-creator (game-audio skill).
 * Uses the browser-native Web Audio API; no external dependencies required.
 *
 * Usage:
 *   import AudioManager from '../audio/AudioManager.js';
 *   import '../audio/sfx.js';  // registers all SFX via AudioManager.register()
 *
 *   // Call once on first user interaction (required by browser autoplay policy):
 *   AudioManager.init();
 *
 *   // Play a registered sound:
 *   AudioManager.play('score');
 *   AudioManager.play('death');
 */

let _ctx = null;
const _sounds = {};
let _ambientNodes = null; // { sources, gains, masterGain }

const AudioManager = {
  init() {
    if (_ctx) return;
    try {
      _ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      // Audio not supported
    }
  },

  resume() {
    if (_ctx && _ctx.state === 'suspended') {
      _ctx.resume().catch(() => {});
    }
  },

  register(name, fn) {
    _sounds[name] = fn;
  },

  play(name) {
    if (!_ctx) return;
    const fn = _sounds[name];
    if (!fn) return;
    try {
      this.resume();
      fn(_ctx);
    } catch (e) {
      // Ignore audio playback errors
    }
  },

  /**
   * Start a continuous ambient layer.
   * @param {function(AudioContext): { sources: [], masterGain: GainNode }} setupFn
   */
  startAmbient(setupFn) {
    if (!_ctx) return;
    this.stopAmbient();
    try {
      this.resume();
      _ambientNodes = setupFn(_ctx);
    } catch (e) {
      // Ambient not supported
    }
  },

  /** Stop ambient layer with a fade-out. */
  stopAmbient() {
    if (!_ambientNodes) return;
    try {
      const mg = _ambientNodes.masterGain;
      if (mg) {
        mg.gain.exponentialRampToValueAtTime(0.001, _ctx.currentTime + 1);
      }
      setTimeout(() => {
        if (_ambientNodes && _ambientNodes.sources) {
          _ambientNodes.sources.forEach(s => { try { s.stop(); } catch (e) {} });
        }
        _ambientNodes = null;
      }, 1100);
    } catch (e) {
      _ambientNodes = null;
    }
  },

  get context() {
    return _ctx;
  },
};

export default AudioManager;
