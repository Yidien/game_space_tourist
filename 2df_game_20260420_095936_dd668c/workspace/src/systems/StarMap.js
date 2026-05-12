import { BODY_TYPES, COLOR_STAR, COLOR_PLANET, COLOR_MOON, COLOR_RUIN, COLOR_SHIP, WORLD_SIZE } from '../core/Constants.js';

// 环面最短距离
function wrapDelta(d) {
  const W = WORLD_SIZE;
  d = ((d % W) + W) % W;
  return d > W / 2 ? d - W : d;
}

/**
 * StarMap — small minimap in the bottom-right corner.
 * Toggle with M key.
 */
export default class StarMap {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.visible = false;

    // Minimap size and position
    this.mapW = 160;
    this.mapH = 160;
    this.mapX = scene.cameras.main.width - this.mapW - 10;
    this.mapY = scene.cameras.main.height - this.mapH - 10;
    this.mapScale = 0.06;

    // Container
    this.container = scene.add.container(0, 0);
    this.container.setDepth(200);
    this.container.setScrollFactor(0);
    this.container.setVisible(false);
    this.container.setAlpha(0);

    // Background panel
    this.bg = scene.add.graphics();
    this.bg.fillStyle(0x050a12, 0.88);
    this.bg.fillRoundedRect(this.mapX - 4, this.mapY - 4, this.mapW + 8, this.mapH + 8, 6);
    this.bg.lineStyle(1, 0x00ffcc, 0.3);
    this.bg.strokeRoundedRect(this.mapX - 4, this.mapY - 4, this.mapW + 8, this.mapH + 8, 6);
    this.container.add(this.bg);

    // Map graphics
    this.mapGfx = scene.add.graphics();
    this.container.add(this.mapGfx);

    // Label
    this.label = scene.add.text(this.mapX + this.mapW / 2, this.mapY - 14, '星域地图', {
      fontFamily: 'monospace', fontSize: '10px', color: '#00ffcc88',
    }).setOrigin(0.5);
    this.container.add(this.label);

    // M key toggle with fade animation
    this.keyM = scene.input.keyboard.addKey('M');
    this.keyM.on('down', () => this.toggle());
  }

  toggle() {
    this.visible = !this.visible;
    if (this.visible) {
      this.container.setVisible(true);
      this.scene.tweens.add({ targets: this.container, alpha: 1, duration: 200 });
      this._drawMap();
    } else {
      this.scene.tweens.add({
        targets: this.container, alpha: 0, duration: 300,
        onComplete: () => this.container.setVisible(false),
      });
    }
  }

  update() {
    if (this.visible) {
      this._drawMap();
    }
  }

  _drawMap() {
    const cx = this.mapX + this.mapW / 2;
    const cy = this.mapY + this.mapH / 2;
    const scale = this.mapScale;
    const ship = this.physics.ship;

    this.mapGfx.clear();

    // Clip region (visual boundary)
    this.mapGfx.fillStyle(0x0a0e1a, 0.5);
    this.mapGfx.fillRect(this.mapX, this.mapY, this.mapW, this.mapH);

    // Draw bodies (用环面坐标算距离)
    for (const body of this.physics.bodies) {
      const dx = wrapDelta(body.x - ship.x) * scale;
      const dy = wrapDelta(body.y - ship.y) * scale;

      // Skip if too far from minimap center
      if (Math.abs(dx) > this.mapW / 2 || Math.abs(dy) > this.mapH / 2) continue;

      const mx = cx + dx;
      const my = cy + dy;

      let color, size;
      switch (body.type) {
        case BODY_TYPES.STAR: color = 0xffcc33; size = 4; break;
        case BODY_TYPES.PLANET: color = 0x3388ff; size = 2.5; break;
        case BODY_TYPES.MOON: color = 0x888899; size = 1.5; break;
        case BODY_TYPES.RUIN: color = 0xff8844; size = 3; break;
        case BODY_TYPES.ASTEROID: color = 0x666655; size = 1.5; break;
        case BODY_TYPES.STAR_GATE: color = 0xffffff; size = 3; break;
        case BODY_TYPES.STAR_TRAIL: color = 0xaa44ff; size = 3; break;
        default: color = 0xffffff; size = 2;
      }

      this.mapGfx.fillStyle(color, 0.9);
      this.mapGfx.fillCircle(mx, my, size);
    }

    // Ship at center
    this.mapGfx.fillStyle(COLOR_SHIP, 1);
    this.mapGfx.fillCircle(cx, cy, 3);
    this.mapGfx.fillStyle(COLOR_SHIP, 0.3);
    this.mapGfx.fillCircle(cx, cy, 6);
  }

  isVisible() {
    return this.visible;
  }
}
