import EventBus from './EventBus.js';

/**
 * GameState — centralised state store.
 * All game state mutations MUST happen here.
 * Scenes read from GameState; they never own shared state.
 */
const GameState = {
  // Legacy fields (kept for compatibility)
  score: 0,
  isGameOver: false,
  isPaused: false,

  // Orbit Archaeologist state
  currentRegion: 0,
  discoveredRuins: 0,
  totalRuins: 0,
  orbitTargetIndex: -1,   // Currently selected orbit target (-1 = none)
  orbitingBodyIndex: -1,  // Body the ship is currently orbiting

  incrementScore(points) {
    this.score += points;
    EventBus.emit('score:changed', this.score);
  },

  setGameOver() {
    this.isGameOver = true;
    EventBus.emit('game:over', { score: this.score });
  },

  setPaused(paused) {
    this.isPaused = paused;
    EventBus.emit('game:paused', paused);
  },

  setRegion(regionIndex) {
    this.currentRegion = regionIndex;
    EventBus.emit('region:changed', regionIndex);
  },

  discoverRuin() {
    this.discoveredRuins += 1;
    EventBus.emit('ruin:discovered', this.discoveredRuins);
  },

  setOrbitTarget(index) {
    this.orbitTargetIndex = index;
    EventBus.emit('orbit:targetChanged', index);
  },

  setOrbitingBody(index) {
    this.orbitingBodyIndex = index;
    EventBus.emit('orbit:bodyChanged', index);
  },

  reset() {
    this.score = 0;
    this.isGameOver = false;
    this.isPaused = false;
    this.currentRegion = 0;
    this.discoveredRuins = 0;
    this.orbitTargetIndex = -1;
    this.orbitingBodyIndex = -1;
    EventBus.emit('state:reset');
  },

  toJSON() {
    return {
      score: this.score,
      isGameOver: this.isGameOver,
      isPaused: this.isPaused,
      currentRegion: this.currentRegion,
      discoveredRuins: this.discoveredRuins,
      orbitTargetIndex: this.orbitTargetIndex,
      orbitingBodyIndex: this.orbitingBodyIndex,
    };
  },
};

export default GameState;
