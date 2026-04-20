/**
 * GameSprites — pixel art data for all game entities.
 *
 * Each export is a 2-D array of hex color strings (null = transparent).
 * The AI agent MUST replace this file with game-specific sprite data.
 * Export names should match the game's entities (e.g. BALL_SPRITE, BRICK_SPRITE).
 *
 * Usage in a Phaser scene:
 *   import { createPhaserTexture } from './PixelArtRenderer.js';
 *   import { PLACEHOLDER_SPRITE } from './GameSprites.js';
 *   createPhaserTexture(this, 'placeholder', PLACEHOLDER_SPRITE, 4);
 */

// Generic 4×4 placeholder — replace with game-specific sprites
export const PLACEHOLDER_SPRITE = [
  [null,      '#aaaaaa', '#aaaaaa', null],
  ['#aaaaaa', '#cccccc', '#cccccc', '#aaaaaa'],
  ['#aaaaaa', '#cccccc', '#cccccc', '#aaaaaa'],
  [null,      '#aaaaaa', '#aaaaaa', null],
];
