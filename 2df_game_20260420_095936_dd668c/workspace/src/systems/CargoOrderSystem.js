import EventBus from '../core/EventBus.js';
import GameState from '../core/GameState.js';
import {
  CARGO_SPEED_PENALTY_LIGHT,
  CARGO_SPEED_PENALTY_HEAVY,
  CARGO_BONUS_BASE,
  CARGO_TIME_BONUS_THRESHOLD,
  CARGO_TIME_BONUS_EXTRA,
  RETROFIT_TYPES,
} from '../core/Constants.js';

/**
 * CargoOrderSystem -- manages cargo delivery orders.
 * Equip the cargo retrofit to activate. Visit a space station to refresh
 * available orders. Accept an order, fly to the target planet in the target
 * region, orbit it to complete delivery. Speed penalty based on cargo size.
 */

// Cargo size definitions
const CARGO_SIZES = [
  { id: 1, name: '轻货', weight: 0.4, speedPenalty: CARGO_SPEED_PENALTY_LIGHT, baseReward: CARGO_BONUS_BASE - 20 },
  { id: 2, name: '标准货', weight: 0.35, speedPenalty: (CARGO_SPEED_PENALTY_LIGHT + CARGO_SPEED_PENALTY_HEAVY) / 2, baseReward: CARGO_BONUS_BASE },
  { id: 3, name: '重货', weight: 0.25, speedPenalty: CARGO_SPEED_PENALTY_HEAVY, baseReward: CARGO_BONUS_BASE + 50 },
];

/**
 * Generate a random cargo size based on weighted probabilities.
 */
function randomCargoSize() {
  const r = Math.random();
  let cumulative = 0;
  for (const size of CARGO_SIZES) {
    cumulative += size.weight;
    if (r <= cumulative) return size;
  }
  return CARGO_SIZES[0];
}

export default class CargoOrderSystem {
  constructor() {
    // Available orders (refreshed at space stations)
    this.availableOrders = [];
    this._nextOrderId = 1;

    // Active order state
    // stored in GameState.activeOrder
  }

  /**
   * Refresh available orders. Called when opening the order menu at a space station.
   * @param {Array} allBodies - All bodies across all regions (for target selection)
   * @param {number} currentRegion - Current region index
   */
  refreshOrders(allBodies, currentRegion) {
    this.availableOrders = [];

    // Filter to planets/ruins as potential targets (exclude space stations, star gates, etc.)
    const validTargets = allBodies.filter(b =>
      b.type === 'planet' || b.type === 'ruin' || b.type === 'moon'
    );

    if (validTargets.length === 0) return;

    for (let i = 0; i < 3; i++) {
      const target = validTargets[Math.floor(Math.random() * validTargets.length)];
      const size = randomCargoSize();

      this.availableOrders.push({
        id: this._nextOrderId++,
        targetBodyId: target.id,
        targetRegion: target.region,
        targetName: target.name || target.id,
        targetBodyType: target.type,
        cargoSize: size.id,
        cargoSizeName: size.name,
        speedPenalty: size.speedPenalty,
        baseReward: size.baseReward,
        crossRegion: target.region !== currentRegion,
      });
    }
  }

  /**
   * Accept an order by ID.
   * @param {number} orderId
   * @returns {boolean} Whether the order was accepted
   */
  acceptOrder(orderId) {
    if (GameState.activeOrder) return false; // Already have an active order

    const order = this.availableOrders.find(o => o.id === orderId);
    if (!order) return false;

    // Set as active order
    GameState.activeOrder = {
      ...order,
      startTime: Date.now(),
    };

    EventBus.emit('cargo:accepted', order);
    return true;
  }

  /**
   * Cancel the active order.
   */
  cancelOrder() {
    if (!GameState.activeOrder) return false;
    GameState.activeOrder = null;
    EventBus.emit('cargo:cancelled');
    return true;
  }

  /**
   * Check if the player has completed the delivery.
   * Called when the player orbits a body.
   * @param {number} region - Current region index
   * @param {string} bodyId - The body being orbited
   * @returns {object|null} Reward info if delivered, null otherwise
   */
  checkDelivery(region, bodyId) {
    const order = GameState.activeOrder;
    if (!order) return null;

    // Check if orbiting the target body in the target region
    if (region !== order.targetRegion || bodyId !== order.targetBodyId) {
      return null;
    }

    // Calculate elapsed time
    const elapsed = (Date.now() - order.startTime) / 1000; // seconds

    // Calculate time bonus
    let timeBonus = 1.0;
    if (elapsed < CARGO_TIME_BONUS_THRESHOLD) {
      // Faster completion = higher bonus, up to CARGO_TIME_BONUS_EXTRA
      timeBonus = 1.0 + (CARGO_TIME_BONUS_EXTRA / CARGO_BONUS_BASE) * (1 - elapsed / CARGO_TIME_BONUS_THRESHOLD);
    }

    const finalReward = Math.round(order.baseReward * timeBonus);

    // Add credits
    GameState.addCredits(finalReward);
    GameState.completedOrders += 1;
    GameState.activeOrder = null;

    EventBus.emit('cargo:delivered', {
      reward: finalReward,
      elapsed,
      timeBonus,
      baseReward: order.baseReward,
    });

    return { reward: finalReward, elapsed, timeBonus };
  }

  /**
   * Get the current speed penalty multiplier.
   * @returns {number} Speed multiplier (1.0 = no penalty)
   */
  getSpeedPenalty() {
    const order = GameState.activeOrder;
    if (!order) return 1.0;
    return order.speedPenalty || 1.0;
  }

  /**
   * Get active order info for display.
   * @returns {object|null}
   */
  getActiveOrder() {
    return GameState.activeOrder;
  }

  /**
   * Get available orders for display.
   * @returns {Array}
   */
  getAvailableOrders() {
    return this.availableOrders;
  }

  /**
   * Check if the player has an active order.
   * @returns {boolean}
   */
  hasActiveOrder() {
    return GameState.activeOrder !== null;
  }
}
