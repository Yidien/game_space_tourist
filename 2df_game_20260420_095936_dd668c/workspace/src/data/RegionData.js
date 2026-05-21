/**
 * RegionData — all region definitions for Orbit Archaeologist.
 * Extracted from GameScene._loadRegion() to keep scene code focused on logic.
 */
import {
  BODY_TYPES,
  MASS_STAR, MASS_PLANET, MASS_MOON, MASS_ASTEROID, MASS_METEOR,
  MASS_RUIN, MASS_STAR_GATE,
} from '../core/Constants.js';

/**
 * @typedef {Object} BodyDef
 * @property {number} x
 * @property {number} y
 * @property {number} mass
 * @property {string} type
 * @property {number} radius
 * @property {number[]} orbitRadii
 * @property {string} id
 * @property {string} [orbitParentId]
 * @property {number} [orbitDist]
 * @property {number} [orbitAngle]
 * @property {number} [targetRegion]
 * @property {string} [gateId]
 */

/**
 * @typedef {Object} RegionDef
 * @property {BodyDef[]} bodies
 * @property {{x:number,y:number,vx:number,vy:number}} shipStart
 * @property {number} [bgTint]
 */

/** @type {RegionDef[]} */
export const REGIONS = [
  // ── Region 0: Central star system ──────────────────────────────
  {
    bodies: [
      // === Central star ===
      { x: 0, y: 0, mass: MASS_STAR * 1.5, type: BODY_TYPES.STAR, radius: 35,
        orbitRadii: [65, 100, 145], id: 'star_main' },

      // Inner planet
      { x: 200, y: 50, mass: MASS_PLANET, type: BODY_TYPES.PLANET, radius: 14,
        orbitRadii: [28, 48], id: 'planet_1' },
      { x: 220, y: 55, mass: MASS_MOON, type: BODY_TYPES.MOON, radius: 5,
        orbitRadii: [15, 25], id: 'moon_1a', orbitParentId: 'planet_1', orbitDist: 30, orbitAngle: 0.5 },

      // Large planet with 1 moon
      { x: -180, y: -120, mass: MASS_PLANET * 1.5, type: BODY_TYPES.PLANET, radius: 16,
        orbitRadii: [32, 55, 80], id: 'planet_2' },
      { x: -150, y: -80, mass: MASS_MOON, type: BODY_TYPES.MOON, radius: 6,
        orbitRadii: [18, 30], id: 'moon_2a', orbitParentId: 'planet_2', orbitDist: 38, orbitAngle: 1.0 },

      // Far planet (no moon)
      { x: 450, y: 300, mass: MASS_PLANET * 0.8, type: BODY_TYPES.PLANET, radius: 12,
        orbitRadii: [25, 45], id: 'planet_3' },

      // Asteroid
      { x: 350, y: -280, mass: MASS_MOON * 0.8, type: BODY_TYPES.ASTEROID, radius: 7,
        orbitRadii: [16, 28], id: 'asteroid_1' },

      // === Ruins ===
      { x: -600, y: -300, mass: MASS_RUIN, type: BODY_TYPES.RUIN, radius: 10,
        orbitRadii: [22, 38, 58], id: 'ruin_1' },
      { x: 700, y: -100, mass: MASS_RUIN * 0.8, type: BODY_TYPES.RUIN, radius: 9,
        orbitRadii: [20, 35, 52], id: 'ruin_2' },
      { x: -200, y: 600, mass: MASS_RUIN * 1.2, type: BODY_TYPES.RUIN, radius: 12,
        orbitRadii: [25, 42, 65], id: 'ruin_3' },

      // === Star Trail ===
      { x: -1300, y: 500, mass: MASS_STAR_GATE, type: BODY_TYPES.STAR_TRAIL, radius: 15,
        orbitRadii: [30], id: 'trail_1', targetRegion: 1, gateId: 'gate_1' },

      // === Star Gate ===
      { x: 500, y: -400, mass: MASS_STAR_GATE, type: BODY_TYPES.STAR_GATE, radius: 0,
        orbitRadii: [25], id: 'gate_back' },

      // === Space Station ===
      { x: 130, y: 80, mass: 80, type: BODY_TYPES.SPACE_STATION, radius: 12,
        orbitRadii: [20, 35], id: 'station_1' },

      // === Star satellites ===
      { x: 400, y: 0, mass: MASS_MOON * 0.6, type: BODY_TYPES.MOON, radius: 5,
        orbitRadii: [14, 24], id: 'moon_sat1', orbitParentId: 'star_main', orbitDist: 280, orbitAngle: 0 },
      { x: -200, y: -346, mass: MASS_MOON * 0.5, type: BODY_TYPES.MOON, radius: 5,
        orbitRadii: [14, 22], id: 'moon_sat3', orbitParentId: 'star_main', orbitDist: 420, orbitAngle: Math.PI * 1.0 },

      // === Edge planets ===
      { x: -1200, y: 800, mass: MASS_PLANET * 0.7, type: BODY_TYPES.PLANET, radius: 11,
        orbitRadii: [22, 38], id: 'edge_p1' },
      { x: -1180, y: 820, mass: MASS_MOON * 0.4, type: BODY_TYPES.MOON, radius: 4,
        orbitRadii: [12, 20], id: 'edge_m1', orbitParentId: 'edge_p1', orbitDist: 26, orbitAngle: 1.0 },
      { x: 1100, y: -900, mass: MASS_PLANET * 0.6, type: BODY_TYPES.PLANET, radius: 10,
        orbitRadii: [20, 34], id: 'edge_p2' },
      { x: -800, y: -1100, mass: MASS_PLANET * 0.5, type: BODY_TYPES.PLANET, radius: 9,
        orbitRadii: [18, 30], id: 'edge_p3' },
      { x: 1200, y: 600, mass: MASS_MOON * 0.6, type: BODY_TYPES.ASTEROID, radius: 7,
        orbitRadii: [16, 28], id: 'edge_a1' },
    ],
    shipStart: { x: 120, y: 120, vx: 0, vy: 0 },
  },

  // ── Region 1: Red star system — fire/heat theme ───────────────
  {
    bodies: [
      { x: 0, y: 0, mass: MASS_STAR * 2, type: BODY_TYPES.STAR, radius: 40,
        orbitRadii: [80, 120, 170], id: 'star_red' },

      // Hot inner planets
      { x: 280, y: -80, mass: MASS_PLANET * 1.8, type: BODY_TYPES.PLANET, radius: 18,
        orbitRadii: [35, 60], id: 'red_planet_1' },
      { x: 310, y: -70, mass: MASS_MOON, type: BODY_TYPES.MOON, radius: 6,
        orbitRadii: [16, 26], id: 'red_moon_1a', orbitParentId: 'red_planet_1', orbitDist: 40, orbitAngle: 0.7 },
      { x: 260, y: -90, mass: MASS_MOON * 0.4, type: BODY_TYPES.MOON, radius: 3,
        orbitRadii: [10, 16], id: 'red_moon_1b', orbitParentId: 'red_planet_1', orbitDist: 58, orbitAngle: 3.8 },

      { x: -350, y: 200, mass: MASS_PLANET * 1.2, type: BODY_TYPES.PLANET, radius: 14,
        orbitRadii: [28, 48], id: 'red_planet_2' },
      { x: -330, y: 210, mass: MASS_MOON * 0.5, type: BODY_TYPES.MOON, radius: 4,
        orbitRadii: [12, 20], id: 'red_moon_2a', orbitParentId: 'red_planet_2', orbitDist: 32, orbitAngle: 1.5 },
      { x: -370, y: 190, mass: MASS_MOON * 0.3, type: BODY_TYPES.MOON, radius: 3,
        orbitRadii: [10, 16], id: 'red_moon_2b', orbitParentId: 'red_planet_2', orbitDist: 48, orbitAngle: 4.8 },

      // Distant cold body
      { x: 600, y: 400, mass: MASS_PLANET * 0.5, type: BODY_TYPES.PLANET, radius: 9,
        orbitRadii: [20, 35], id: 'red_planet_3' },
      { x: 620, y: 420, mass: MASS_MOON * 0.5, type: BODY_TYPES.MOON, radius: 4,
        orbitRadii: [12, 20], id: 'red_moon_3a', orbitParentId: 'red_planet_3', orbitDist: 24, orbitAngle: 2.3 },

      // Asteroids
      { x: -500, y: -400, mass: MASS_MOON * 0.6, type: BODY_TYPES.ASTEROID, radius: 6,
        orbitRadii: [14, 24], id: 'red_asteroid_1' },
      { x: -530, y: -380, mass: MASS_MOON * 0.4, type: BODY_TYPES.ASTEROID, radius: 5,
        orbitRadii: [12, 20], id: 'red_asteroid_2' },

      // Ruins
      { x: 400, y: -500, mass: MASS_RUIN, type: BODY_TYPES.RUIN, radius: 10,
        orbitRadii: [22, 38, 56], id: 'red_ruin_1' },
      { x: 420, y: -490, mass: MASS_MOON * 0.4, type: BODY_TYPES.MOON, radius: 3,
        orbitRadii: [10, 16], id: 'red_moon_ruin1', orbitParentId: 'red_ruin_1', orbitDist: 28, orbitAngle: 1.0 },
      { x: -700, y: -100, mass: MASS_RUIN * 0.8, type: BODY_TYPES.RUIN, radius: 9,
        orbitRadii: [20, 34, 50], id: 'red_ruin_2' },
      { x: -670, y: -80, mass: MASS_MOON * 0.3, type: BODY_TYPES.MOON, radius: 3,
        orbitRadii: [10, 16], id: 'red_moon_ruin2', orbitParentId: 'red_ruin_2', orbitDist: 22, orbitAngle: 3.0 },

      // More planets
      { x: -200, y: -600, mass: MASS_PLANET, type: BODY_TYPES.PLANET, radius: 12,
        orbitRadii: [26, 44], id: 'red_planet_4' },
      { x: -180, y: -610, mass: MASS_MOON * 0.5, type: BODY_TYPES.MOON, radius: 4,
        orbitRadii: [12, 20], id: 'red_moon_4a', orbitParentId: 'red_planet_4', orbitDist: 28, orbitAngle: 0.6 },
      { x: 700, y: -300, mass: MASS_PLANET * 0.7, type: BODY_TYPES.PLANET, radius: 10,
        orbitRadii: [22, 38], id: 'red_planet_5' },
      { x: 720, y: -290, mass: MASS_MOON * 0.4, type: BODY_TYPES.MOON, radius: 3,
        orbitRadii: [10, 16], id: 'red_moon_5a', orbitParentId: 'red_planet_5', orbitDist: 22, orbitAngle: 4.0 },

      // Star Gate (arrival from region 0)
      { x: 200, y: 200, mass: MASS_STAR_GATE, type: BODY_TYPES.STAR_GATE, radius: 0,
        orbitRadii: [25], id: 'gate_arrive_1' },
      // Star Trail (warp back to region 0)
      { x: 1200, y: -300, mass: MASS_STAR_GATE, type: BODY_TYPES.STAR_TRAIL, radius: 15,
        orbitRadii: [30], id: 'trail_2', targetRegion: 0, gateId: 'gate_back' },

      // Space Station
      { x: 350, y: 250, mass: 80, type: BODY_TYPES.SPACE_STATION, radius: 14,
        orbitRadii: [22, 40], id: 'red_station_1' },

      // Additional planets
      { x: -800, y: 500, mass: MASS_PLANET * 0.9, type: BODY_TYPES.PLANET, radius: 13,
        orbitRadii: [26, 44], id: 'red_planet_6' },
      { x: -780, y: 510, mass: MASS_MOON * 0.4, type: BODY_TYPES.MOON, radius: 4,
        orbitRadii: [12, 20], id: 'red_moon_6a', orbitParentId: 'red_planet_6', orbitDist: 30, orbitAngle: 1.3 },
      { x: 900, y: 600, mass: MASS_PLANET * 1.1, type: BODY_TYPES.PLANET, radius: 15,
        orbitRadii: [30, 50], id: 'red_planet_7' },
      { x: 920, y: 590, mass: MASS_MOON * 0.5, type: BODY_TYPES.MOON, radius: 4,
        orbitRadii: [12, 20], id: 'red_moon_7a', orbitParentId: 'red_planet_7', orbitDist: 34, orbitAngle: 2.8 },
      { x: 880, y: 620, mass: MASS_MOON * 0.3, type: BODY_TYPES.MOON, radius: 3,
        orbitRadii: [10, 16], id: 'red_moon_7b', orbitParentId: 'red_planet_7', orbitDist: 52, orbitAngle: 5.1 },
      { x: -1000, y: -400, mass: MASS_PLANET * 0.6, type: BODY_TYPES.PLANET, radius: 10,
        orbitRadii: [22, 36], id: 'red_planet_8' },
      { x: -980, y: -410, mass: MASS_MOON * 0.4, type: BODY_TYPES.MOON, radius: 3,
        orbitRadii: [10, 16], id: 'red_moon_8a', orbitParentId: 'red_planet_8', orbitDist: 24, orbitAngle: 3.5 },

      // Inner asteroid belt at ~300 from star
      { x: 300, y: 0, mass: MASS_MOON * 0.4, type: BODY_TYPES.ASTEROID, radius: 5,
        orbitRadii: [12, 20], id: 'red_ibelt_1', orbitParentId: 'star_red', orbitDist: 300, orbitAngle: 0 },
      { x: 212, y: 212, mass: MASS_MOON * 0.3, type: BODY_TYPES.ASTEROID, radius: 5,
        orbitRadii: [12, 20], id: 'red_ibelt_2', orbitParentId: 'star_red', orbitDist: 300, orbitAngle: Math.PI * 0.25 },
      { x: 0, y: 300, mass: MASS_MOON * 0.4, type: BODY_TYPES.ASTEROID, radius: 5,
        orbitRadii: [12, 20], id: 'red_ibelt_3', orbitParentId: 'star_red', orbitDist: 300, orbitAngle: Math.PI * 0.5 },
      { x: -212, y: 212, mass: MASS_MOON * 0.3, type: BODY_TYPES.ASTEROID, radius: 5,
        orbitRadii: [12, 20], id: 'red_ibelt_4', orbitParentId: 'star_red', orbitDist: 300, orbitAngle: Math.PI * 0.75 },
      { x: -300, y: 0, mass: MASS_MOON * 0.4, type: BODY_TYPES.ASTEROID, radius: 5,
        orbitRadii: [12, 20], id: 'red_ibelt_5', orbitParentId: 'star_red', orbitDist: 300, orbitAngle: Math.PI },
      { x: -212, y: -212, mass: MASS_MOON * 0.3, type: BODY_TYPES.ASTEROID, radius: 5,
        orbitRadii: [12, 20], id: 'red_ibelt_6', orbitParentId: 'star_red', orbitDist: 300, orbitAngle: Math.PI * 1.25 },

      // Star satellites
      { x: 400, y: 0, mass: MASS_MOON * 0.7, type: BODY_TYPES.MOON, radius: 6,
        orbitRadii: [14, 24], id: 'red_moon_s1', orbitParentId: 'star_red', orbitDist: 420, orbitAngle: 0 },
      { x: 283, y: 283, mass: MASS_MOON * 0.6, type: BODY_TYPES.MOON, radius: 5,
        orbitRadii: [12, 22], id: 'red_moon_s2', orbitParentId: 'star_red', orbitDist: 360, orbitAngle: Math.PI * 0.25 },
      { x: 0, y: 400, mass: MASS_MOON * 0.6, type: BODY_TYPES.MOON, radius: 5,
        orbitRadii: [12, 22], id: 'red_moon_s3', orbitParentId: 'star_red', orbitDist: 480, orbitAngle: Math.PI * 0.5 },
      { x: -283, y: 283, mass: MASS_MOON * 0.5, type: BODY_TYPES.MOON, radius: 5,
        orbitRadii: [12, 20], id: 'red_moon_s4', orbitParentId: 'star_red', orbitDist: 340, orbitAngle: Math.PI * 0.75 },
      { x: -400, y: 0, mass: MASS_MOON * 0.7, type: BODY_TYPES.MOON, radius: 6,
        orbitRadii: [14, 24], id: 'red_moon_s5', orbitParentId: 'star_red', orbitDist: 500, orbitAngle: Math.PI },
      { x: -283, y: -283, mass: MASS_MOON * 0.5, type: BODY_TYPES.MOON, radius: 5,
        orbitRadii: [12, 20], id: 'red_moon_s6', orbitParentId: 'star_red', orbitDist: 380, orbitAngle: Math.PI * 1.25 },
      { x: 0, y: -400, mass: MASS_MOON * 0.6, type: BODY_TYPES.MOON, radius: 5,
        orbitRadii: [12, 22], id: 'red_moon_s7', orbitParentId: 'star_red', orbitDist: 450, orbitAngle: Math.PI * 1.5 },
      { x: 283, y: -283, mass: MASS_MOON * 0.5, type: BODY_TYPES.MOON, radius: 5,
        orbitRadii: [12, 20], id: 'red_moon_s8', orbitParentId: 'star_red', orbitDist: 330, orbitAngle: Math.PI * 1.75 },

      // Outer asteroid belt at ~650
      { x: 650, y: 0, mass: MASS_MOON * 0.6, type: BODY_TYPES.ASTEROID, radius: 7,
        orbitRadii: [16, 26], id: 'red_abelt_1', orbitParentId: 'star_red', orbitDist: 650, orbitAngle: 0 },
      { x: 460, y: 460, mass: MASS_MOON * 0.5, type: BODY_TYPES.ASTEROID, radius: 7,
        orbitRadii: [16, 24], id: 'red_abelt_2', orbitParentId: 'star_red', orbitDist: 650, orbitAngle: Math.PI * 0.25 },
      { x: 0, y: 650, mass: MASS_MOON * 0.5, type: BODY_TYPES.ASTEROID, radius: 6,
        orbitRadii: [14, 22], id: 'red_abelt_3', orbitParentId: 'star_red', orbitDist: 650, orbitAngle: Math.PI * 0.5 },
      { x: -460, y: 460, mass: MASS_MOON * 0.6, type: BODY_TYPES.ASTEROID, radius: 7,
        orbitRadii: [16, 26], id: 'red_abelt_4', orbitParentId: 'star_red', orbitDist: 650, orbitAngle: Math.PI * 0.75 },
      { x: -650, y: 0, mass: MASS_MOON * 0.6, type: BODY_TYPES.ASTEROID, radius: 7,
        orbitRadii: [16, 26], id: 'red_abelt_5', orbitParentId: 'star_red', orbitDist: 650, orbitAngle: Math.PI },
      { x: -460, y: -460, mass: MASS_MOON * 0.5, type: BODY_TYPES.ASTEROID, radius: 6,
        orbitRadii: [14, 22], id: 'red_abelt_6', orbitParentId: 'star_red', orbitDist: 650, orbitAngle: Math.PI * 1.25 },
      { x: 0, y: -650, mass: MASS_MOON * 0.5, type: BODY_TYPES.ASTEROID, radius: 6,
        orbitRadii: [14, 22], id: 'red_abelt_7', orbitParentId: 'star_red', orbitDist: 650, orbitAngle: Math.PI * 1.5 },
      { x: 460, y: -460, mass: MASS_MOON * 0.6, type: BODY_TYPES.ASTEROID, radius: 7,
        orbitRadii: [16, 26], id: 'red_abelt_8', orbitParentId: 'star_red', orbitDist: 650, orbitAngle: Math.PI * 1.75 },

      // Meteors
      { x: 250, y: 350, mass: MASS_METEOR, type: BODY_TYPES.METEOR, radius: 3,
        orbitRadii: [8, 14], id: 'red_meteor_1' },
      { x: -400, y: 350, mass: MASS_METEOR * 0.8, type: BODY_TYPES.METEOR, radius: 2,
        orbitRadii: [7, 12], id: 'red_meteor_2' },
      { x: 500, y: -200, mass: MASS_METEOR, type: BODY_TYPES.METEOR, radius: 3,
        orbitRadii: [8, 14], id: 'red_meteor_3' },
      { x: -250, y: -350, mass: MASS_METEOR * 0.7, type: BODY_TYPES.METEOR, radius: 2,
        orbitRadii: [6, 10], id: 'red_meteor_4' },
      { x: 650, y: -500, mass: MASS_METEOR, type: BODY_TYPES.METEOR, radius: 3,
        orbitRadii: [8, 14], id: 'red_meteor_5' },
      { x: -700, y: 400, mass: MASS_METEOR * 0.6, type: BODY_TYPES.METEOR, radius: 2,
        orbitRadii: [6, 10], id: 'red_meteor_6' },

      // Edge planets
      { x: 1200, y: 900, mass: MASS_PLANET * 0.8, type: BODY_TYPES.PLANET, radius: 12,
        orbitRadii: [24, 40], id: 'red_edge_p1' },
      { x: 1230, y: 920, mass: MASS_MOON * 0.4, type: BODY_TYPES.MOON, radius: 4,
        orbitRadii: [12, 20], id: 'red_edge_m1', orbitParentId: 'red_edge_p1', orbitDist: 28, orbitAngle: 2.0 },
      { x: -1100, y: -900, mass: MASS_PLANET * 0.6, type: BODY_TYPES.PLANET, radius: 10,
        orbitRadii: [20, 34], id: 'red_edge_p2' },
      { x: -1080, y: -880, mass: MASS_MOON * 0.3, type: BODY_TYPES.MOON, radius: 3,
        orbitRadii: [10, 16], id: 'red_edge_m2', orbitParentId: 'red_edge_p2', orbitDist: 22, orbitAngle: 4.0 },
      { x: 900, y: -1100, mass: MASS_PLANET * 0.5, type: BODY_TYPES.PLANET, radius: 9,
        orbitRadii: [18, 30], id: 'red_edge_p3' },
      { x: -1200, y: 700, mass: MASS_MOON * 0.5, type: BODY_TYPES.ASTEROID, radius: 6,
        orbitRadii: [14, 22], id: 'red_edge_a1' },
    ],
    shipStart: { x: 150, y: 150, vx: 0, vy: 0 },
    bgTint: 0x1a0505,
  },
];

/**
 * Get a region definition by index (falls back to region 0).
 */
export function getRegion(index) {
  return REGIONS[index] || REGIONS[0];
}
