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
export const WORMHOLE_DETECT_RANGE = 150;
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

// ---------------------------------------------------------------------------
// Orbital mechanics (ship flight)
// ---------------------------------------------------------------------------
export const FUEL_BURN_RATE = 0.12;
export const FUEL_REGEN_RATE = 0.06;
export const THRUST_POWER = 80;
export const MAX_SPEED = 400;
export const GENTLE_BRAKE_THRESHOLD = 20;

// ---------------------------------------------------------------------------
// Wormhole interior space
// ---------------------------------------------------------------------------
export const WORMHOLE_SHIP_THRUST = 300;
export const WORMHOLE_SHIP_FRICTION = 0.3;
export const WORMHOLE_SHIP_MAX_SPEED = 250;
export const WORMHOLE_EDGE_MIN_RADIUS = 50;
export const WORMHOLE_EDGE_COLLISION_OFFSET = 10;
export const WORMHOLE_EXIT_RANGE = 60;
export const WORMHOLE_TREASURE_DETECT_RANGE = 50;
export const WORMHOLE_TREASURE_DISCOVER_RANGE = 200;
export const WORMHOLE_TREASURE_REWARD_MIN = 20;
export const WORMHOLE_TREASURE_REWARD_MAX = 60;
export const WORMHOLE_BOUNCE_VELOCITY = 150;
export const WORMHOLE_EDGE_SHRINK_INTERVAL_MIN = 5;
export const WORMHOLE_EDGE_SHRINK_INTERVAL_MAX = 15;
export const WORMHOLE_STAR_COUNT = 40;

// ---------------------------------------------------------------------------
// HUD layout
// ---------------------------------------------------------------------------
export const HUD_FUEL_BAR_X = 14;
export const HUD_FUEL_BAR_Y = 68;
export const HUD_FUEL_BAR_W = 80;
export const HUD_FUEL_BAR_H = 6;
export const HUD_NOTIFICATION_Y = 65;

// ---------------------------------------------------------------------------
// Additional font sizes
// ---------------------------------------------------------------------------
export const FONT_SIZE_XS = '11px';
export const FONT_SIZE_SM = '13px';
export const FONT_SIZE_LG = '20px';
export const FONT_SIZE_XL = '28px';

// ---------------------------------------------------------------------------
// Event name registry — single source of truth for all EventBus events
// ---------------------------------------------------------------------------
export const EVENTS = {
  // Ship
  SHIP_ORBIT_START: 'ship:orbitStart',
  SHIP_LAUNCHED: 'ship:launched',
  SHIP_EMERG_STOP: 'ship:emergStop',
  // Orbit
  ORBIT_TARGET_CHANGED: 'orbit:targetChanged',
  ORBIT_LEVEL_SWITCHED: 'orbit:levelSwitched',
  // Ruin
  RUIN_DISCOVERED: 'ruin:discovered',
  RUIN_SCANNED: 'ruin:scanned',
  // Signal / Probe
  SIGNAL_DETECT: 'signal:detect',
  SIGNAL_SCAN_START: 'signal:scanStart',
  SIGNAL_SCAN_COMPLETE: 'signal:scanComplete',
  SIGNAL_LOCKED: 'signal:locked',
  PROBE_DEPLOYED: 'probe:deployed',
  // Wormhole
  WORMHOLE_ENTER: 'wormhole:enter',
  WORMHOLE_EXIT: 'wormhole:exit',
  WORMHOLE_DETECT: 'wormhole:detect',
  WORMHOLE_EDGE_HIT: 'wormhole:edgeHit',
  TREASURE_COLLECTED: 'treasure:collected',
  // Cargo
  CARGO_ACCEPTED: 'cargo:accepted',
  CARGO_DELIVERED: 'cargo:delivered',
  CARGO_CANCELLED: 'cargo:cancelled',
  // Retrofit / Upgrade
  RETROFIT_UNLOCKED: 'retrofit:unlocked',
  RETROFIT_CHANGED: 'retrofit:changed',
  UPGRADE_BOUGHT: 'upgrade:bought',
  // Station / Gate / Trail
  STATION_ENTERING: 'station:entering',
  STATION_ARRIVED: 'station:arrived',
  STATION_OPENED: 'station:opened',
  STATION_CLOSED: 'station:closed',
  DOCKING_MUTE: 'docking:mute',
  GATE_ENTERED: 'gate:entered',
  TRAIL_ENTERED: 'trail:entered',
  TRAIL_WARP: 'trail:warp',
  // Economy
  CREDITS_CHANGED: 'credits:changed',
  SCORE_CHANGED: 'score:changed',
  // Region
  REGION_CHANGED: 'region:changed',
};
