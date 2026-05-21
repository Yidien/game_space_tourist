/**
 * MathUtils — shared math utilities for Orbit Archaeologist.
 * Eliminates duplicated helper functions across systems.
 */
import { WORLD_SIZE, BODY_TYPES, COLOR_STAR, COLOR_PLANET, COLOR_MOON, COLOR_ASTEROID, COLOR_RUIN, COLOR_METEOR, COLOR_SPACE_STATION, COLOR_STAR_GATE } from './Constants.js';

/**
 * Wrap delta to shortest path on torus of size WORLD_SIZE.
 * @param {number} d - raw delta
 * @returns {number} wrapped delta in [-W/2, W/2]
 */
export function wrapDelta(d) {
  const W = WORLD_SIZE;
  d = ((d % W) + W) % W;
  return d > W / 2 ? d - W : d;
}

/**
 * Wrap coord to be nearest to ref on torus.
 * @param {number} coord - coordinate to wrap
 * @param {number} ref - reference coordinate
 * @returns {number} wrapped coordinate
 */
export function wrapNear(coord, ref) {
  const W = WORLD_SIZE;
  let d = coord - ref;
  d = ((d % W) + W) % W;
  return d > W / 2 ? ref + d - W : ref + d;
}

/**
 * Torus-aware distance between two points.
 */
export function distance(x1, y1, x2, y2) {
  const dx = wrapDelta(x2 - x1);
  const dy = wrapDelta(y2 - y1);
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Torus-aware squared distance (avoids sqrt for comparisons).
 */
export function distanceSq(x1, y1, x2, y2) {
  const dx = wrapDelta(x2 - x1);
  const dy = wrapDelta(y2 - y1);
  return dx * dx + dy * dy;
}

/**
 * Draw a V-shaped arrowhead at a point along a direction.
 * @param {Phaser.GameObjects.Graphics} gfx - graphics object
 * @param {number} px - tip x
 * @param {number} py - tip y
 * @param {number} angle - direction angle in radians (pointing outward)
 * @param {number} size - wing length
 * @param {number} color - hex color
 * @param {number} alpha - opacity
 * @param {number} [wingAngle=2.5] - spread angle of wings
 */
export function drawArrowhead(gfx, px, py, angle, size, color, alpha, wingAngle = 2.5) {
  gfx.lineStyle(1.5, color, alpha);
  gfx.lineBetween(
    px, py,
    px + Math.cos(angle + wingAngle) * size,
    py + Math.sin(angle + wingAngle) * size
  );
  gfx.lineBetween(
    px, py,
    px + Math.cos(angle - wingAngle) * size,
    py + Math.sin(angle - wingAngle) * size
  );
}

/**
 * Get the canonical display color for a body type.
 * Consolidates duplicated switch/case blocks from OrbitalSwitch and StarMap.
 */
export function getBodyColor(type) {
  switch (type) {
    case BODY_TYPES.STAR: return COLOR_STAR;
    case BODY_TYPES.PLANET: return COLOR_PLANET;
    case BODY_TYPES.MOON: return COLOR_MOON;
    case BODY_TYPES.ASTEROID: return COLOR_ASTEROID;
    case BODY_TYPES.METEOR: return COLOR_METEOR;
    case BODY_TYPES.RUIN: return COLOR_RUIN;
    case BODY_TYPES.SPACE_STATION: return COLOR_SPACE_STATION;
    case BODY_TYPES.STAR_GATE: return COLOR_STAR_GATE;
    case BODY_TYPES.STAR_TRAIL: return 0xaa44ff;
    case BODY_TYPES.SIGNAL_SOURCE: return 0xff8844;
    default: return 0xffffff;
  }
}

/**
 * Find a random position that avoids all bodies by a minimum radius.
 * Consolidates duplicated logic from SignalSourceSystem and WormholeSystem.
 * @param {Array} bodies - array of body objects with {x, y}
 * @param {number} avoidRadius - minimum distance from any body
 * @param {number} [worldScale=0.8] - fraction of WORLD_SIZE to use as spawn area
 * @param {number} [maxAttempts=50] - max placement attempts
 * @returns {{x: number, y: number}} random position
 */
export function randomPosAvoidBodies(bodies, avoidRadius, worldScale = 0.8, maxAttempts = 50) {
  const W = WORLD_SIZE;
  const halfRange = W * worldScale * 0.5;
  let x, y, valid;
  let attempts = 0;

  do {
    x = (Math.random() - 0.5) * 2 * halfRange;
    y = (Math.random() - 0.5) * 2 * halfRange;
    valid = true;
    for (const body of bodies) {
      const dx = wrapDelta(body.x - x);
      const dy = wrapDelta(body.y - y);
      if (dx * dx + dy * dy < avoidRadius * avoidRadius) {
        valid = false;
        break;
      }
    }
    attempts++;
  } while (!valid && attempts < maxAttempts);

  return { x, y };
}
