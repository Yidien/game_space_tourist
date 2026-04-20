/**
 * Constants — shared constants for the game.
 * AI should add game-specific constants here rather than scattering magic numbers.
 */

// Canvas
export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 600;

// Physics (default: no gravity — override for platformers)
export const PHYSICS_GRAVITY = 0;

// Scene keys
export const SCENE_BOOT = 'BootScene';
export const SCENE_GAME = 'GameScene';

// UI
export const COLOR_UI_BG = 0x000000;
export const COLOR_UI_TEXT = 0xffffff;

export const FONT_SIZE_LARGE = '32px';
export const FONT_SIZE_MEDIUM = '24px';
export const FONT_SIZE_SMALL = '16px';

// ---------------------------------------------------------------------------
// Orbit Archaeologist — Game Constants
// ---------------------------------------------------------------------------

// Gravity Physics
export const GRAVITY_G = 600;            // Gravitational constant (tuned for 2D fun)
export const GRAVITY_MIN_DIST = 30;      // Minimum distance to prevent singularity
export const MAX_BODIES = 20;            // Max celestial bodies per region

// Body types
export const BODY_TYPES = {
  STAR: 'star',
  PLANET: 'planet',
  MOON: 'moon',
  ASTEROID: 'asteroid',
  RUIN: 'ruin',
};

// Body masses
export const MASS_STAR = 500;
export const MASS_PLANET = 100;
export const MASS_MOON = 20;
export const MASS_ASTEROID = 5;
export const MASS_RUIN = 50;

// Body colors
export const COLOR_STAR = 0xffcc33;
export const COLOR_PLANET = 0x3388ff;
export const COLOR_MOON = 0x888899;
export const COLOR_ASTEROID = 0x666655;
export const COLOR_RUIN = 0xff8844;

// Ship
export const COLOR_SHIP = 0x00ffaa;
export const SHIP_MASS = 1;
export const SHIP_ORBIT_RADIUS = 50;

// Contour visualization
export const CONTOUR_GRID_SIZE = 800;   // Total grid area size
export const CONTOUR_CELL_SIZE = 20;    // Cell size for contour grid
export const CONTOUR_LEVELS = 8;        // Number of contour line levels
export const CONTOUR_COLOR = 0x00ffcc;  // Cyan contour lines
export const CONTOUR_ALPHA = 0.35;      // Line transparency
export const CONTOUR_BG_COLOR = 0x0a0e1a; // Background color

// Camera
export const CAMERA_ZOOM_MIN = 0.3;
export const CAMERA_ZOOM_MAX = 2.0;
export const CAMERA_ZOOM_SPEED = 0.05;
export const CAMERA_FOLLOW_LERP = 0.08;

// Input keys
export const KEY_ORBIT_NEXT = 'TAB';
export const KEY_ORBIT_PREV = 'SHIFT';
