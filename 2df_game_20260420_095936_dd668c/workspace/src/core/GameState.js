import EventBus from './EventBus.js';
import { INITIAL_CREDITS } from './Constants.js';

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
  orbitTargetIndex: -1,
  orbitingBodyIndex: -1,

  // 经济与升级
  credits: 0,
  upgrades: {
    engine: 0,     // 引擎等级（速度上限提升）
    fuel: 0,       // 油箱等级（燃料容量提升）
    cargo: 0,      // 货仓等级（遗迹扫描奖励提升）
    emergStop: 0,  // 急停能力（0=未解锁，1=已解锁）
  },

  // 改装件系统
  equippedRetrofit: null,              // 当前装备的改装件 ID (null / 'probe' / 'wormhole' / 'cargo')
  retrofitUnlocked: { probe: false, wormhole: false, cargo: false },

  // 订单系统
  activeOrder: null,                   // 当前激活的订单
  completedOrders: 0,                  // 已完成订单数

  // 虫洞空间
  inWormholeSpace: false,              // 是否在虫洞空间中
  lastDockedStation: null,             // 上次停靠的空间站

  addCredits(amount) {
    this.credits += amount;
    EventBus.emit('credits:changed', this.credits);
  },

  buyUpgrade(type) {
    if (this.upgrades[type] === undefined) return false;
    const cost = this.getUpgradeCost(type);
    if (this.credits < cost) return false;
    this.credits -= cost;
    this.upgrades[type] += 1;
    EventBus.emit('upgrade:bought', { type, level: this.upgrades[type] });
    return true;
  },

  getUpgradeCost(type) {
    const level = this.upgrades[type] || 0;
    const base = { engine: 50, fuel: 40, cargo: 60, emergStop: 100 };
    return (base[type] || 50) * (level + 1);
  },

  getUpgradeMaxLevel(type) {
    return type === 'emergStop' ? 1 : 3;
  },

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
    this.credits = INITIAL_CREDITS;
    this.upgrades = { engine: 0, fuel: 0, cargo: 0, emergStop: 0 };
    this.equippedRetrofit = null;
    this.retrofitUnlocked = { probe: false, wormhole: false, cargo: false };
    this.activeOrder = null;
    this.completedOrders = 0;
    this.inWormholeSpace = false;
    this.lastDockedStation = null;
    this.wormholeEntryPos = null;    // {x, y} 进入虫洞时的飞船位置
    this.wormholeEntryRetrofit = null; // 进入虫洞时的改装件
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
      credits: this.credits,
      upgrades: { ...this.upgrades },
      equippedRetrofit: this.equippedRetrofit,
      retrofitUnlocked: { ...this.retrofitUnlocked },
      activeOrder: this.activeOrder,
      completedOrders: this.completedOrders,
      inWormholeSpace: this.inWormholeSpace,
      lastDockedStation: this.lastDockedStation,
    };
  },
};

export default GameState;
