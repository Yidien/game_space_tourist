import EventBus from '../core/EventBus.js';
import GameState from '../core/GameState.js';
import { SCORE_PER_ENEMY, SCORE_PER_LEVEL } from '../core/Constants.js';

/**
 * ScoreSystem — example system template.
 * Listens to game events and updates GameState score.
 * Pure system: no rendering, only state mutations via GameState.
 *
 * AI: add game-specific scoring events and logic as needed.
 */
export default class ScoreSystem {
  constructor() {
    this._unsubs = [];
    this._unsubs.push(EventBus.on('enemy:killed', () => {
      GameState.incrementScore(SCORE_PER_ENEMY);
    }));
    this._unsubs.push(EventBus.on('level:complete', () => {
      GameState.incrementScore(SCORE_PER_LEVEL);
    }));
  }

  destroy() {
    this._unsubs.forEach(fn => fn());
  }
}
