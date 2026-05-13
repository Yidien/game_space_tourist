/**
 * Constants — shared constants for the game.
 * AI should add game-specific constants here rather than scattering magic numbers.
 */

// Canvas
export const CANVAS_WIDTH = 1080;
export const CANVAS_HEIGHT = 800;

// World size (for wrapping)
export const WORLD_SIZE = 3000;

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
  METEOR: 'meteor',
  RUIN: 'ruin',
  SPACE_STATION: 'space_station',
  STAR_GATE: 'star_gate',
  STAR_TRAIL: 'star_trail',
  SIGNAL_SOURCE: 'signal_source',
};

// Body masses
export const MASS_STAR = 500;
export const MASS_PLANET = 100;
export const MASS_MOON = 20;
export const MASS_ASTEROID = 5;
export const MASS_METEOR = 3;          // 陨石质量小，受引力影响明显
export const MASS_RUIN = 50;
export const MASS_SPACE_STATION = 80;  // 空间站
export const MASS_STAR_GATE = 0;

// Body colors
export const COLOR_STAR = 0xffcc33;
export const COLOR_PLANET = 0x3388ff;
export const COLOR_MOON = 0x888899;
export const COLOR_ASTEROID = 0x666655;
export const COLOR_METEOR = 0xcc8844;
export const COLOR_RUIN = 0xff8844;
export const COLOR_SPACE_STATION = 0x00ccaa;
export const COLOR_STAR_GATE = 0xaa44ff;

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

// Scene keys (new)
export const SCENE_WORMHOLE = 'WormholeSpaceScene';

// Economy
export const INITIAL_CREDITS = 100;
export const RETROFIT_COST = 30;
export const RETROFIT_TYPES = { PROBE: 'probe', WORMHOLE: 'wormhole', CARGO: 'cargo' };

// Signal source (probe)
export const SIGNAL_SOURCE_COUNT = 3;
export const SIGNAL_SOURCE_REFRESH = 60;
export const SIGNAL_SCAN_TIME = 3;
export const SIGNAL_REWARD = 25;

// Wormhole
export const WORMHOLE_LIFETIME_MIN = 30;
export const WORMHOLE_LIFETIME_MAX = 90;
export const WORMHOLE_DETECT_RANGE = 150;
export const WORMHOLE_ENTER_RANGE = 30;
export const WORMHOLE_SPACE_RADIUS = 800;
export const WORMHOLE_SHRINK_RATE_MIN = 2;
export const WORMHOLE_SHRINK_RATE_MAX = 8;
export const WORMHOLE_TREASURE_COUNT = 5;
export const WORMHOLE_TREASURE_REWARD = 40;
export const WORMHOLE_TREASURE_SEARCH_TIME = 3;
export const WORMHOLE_REFRESH_INTERVAL = 30;

// Cargo
export const CARGO_SPEED_PENALTY_LIGHT = 0.4;
export const CARGO_SPEED_PENALTY_HEAVY = 0.25;
export const CARGO_BONUS_BASE = 50;
export const CARGO_TIME_BONUS_THRESHOLD = 60;
export const CARGO_TIME_BONUS_EXTRA = 30;

// Tab hint
export const TAB_HINT_DURATION = 5;
