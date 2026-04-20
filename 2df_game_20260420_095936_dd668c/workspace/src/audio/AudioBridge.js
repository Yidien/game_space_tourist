/**
 * AudioBridge — connects EventBus events to AudioManager playback.
 *
 * Call initAudioBridge() once after AudioManager.init() to wire up
 * game events to sound effects automatically.
 *
 * AI: add game-specific event→sound mappings here.
 */
import EventBus from '../core/EventBus.js';
import AudioManager from './AudioManager.js';

export function initAudioBridge() {
  EventBus.on('score:changed', () => AudioManager.play('score'));
  EventBus.on('game:over', () => AudioManager.play('death'));
  EventBus.on('player:jumped', () => AudioManager.play('jump'));
}
