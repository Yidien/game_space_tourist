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

  /**
   * 设置环境音量（带平滑过渡）
   * @param {number} target 0.0 ~ 1.0 目标音量
   * @param {number} duration 过渡时间（秒）
   */
  setAmbientVolume(target, duration = 0.8) {
    if (!_ctx) return;
    const gain = (_ambientNodes && _ambientNodes.masterGain) || this._sceneAmbientMaster;
    if (!gain) return;
    try {
      gain.gain.cancelScheduledValues(_ctx.currentTime);
      gain.gain.setValueAtTime(gain.gain.value, _ctx.currentTime);
      if (target <= 0.001) {
        // 精确归零：linearRamp 可以到达 0，setTargetAtTime 只能趋近
        gain.gain.linearRampToValueAtTime(0, _ctx.currentTime + duration);
      } else {
        gain.gain.setTargetAtTime(target, _ctx.currentTime, duration * 0.3);
      }
    } catch (e) {}
  },

  /** 存储场景级环境音 master gain（由 GameScene 设置） */
  setSceneAmbientMaster(gainNode) {
    this._sceneAmbientMaster = gainNode;
  },
};

export default AudioManager;
