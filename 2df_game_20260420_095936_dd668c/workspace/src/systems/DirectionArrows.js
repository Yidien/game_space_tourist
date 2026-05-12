import GameState from '../core/GameState.js';
import { BODY_TYPES, WORLD_SIZE, RETROFIT_TYPES } from '../core/Constants.js';

// 环面最短距离（世界是环形的）
function wrapDelta(d) {
  const W = WORLD_SIZE;
  d = ((d % W) + W) % W;
  return d > W / 2 ? d - W : d;
}

/**
 * DirectionArrows — shows direction indicators for star gates and star trails.
 * Hold TAB to show, release to fade out.
 * Hold E to show retrofit-specific targets (probe=signal, wormhole=wormhole).
 */
export default class DirectionArrows {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.alpha = 0;
    this.targetAlpha = 0;

    // TAB 箭头图形
    this.graphics = scene.add.graphics();
    this.graphics.setScrollFactor(0);
    this.graphics.setDepth(150);

    // E 键探测箭头图形（独立于 TAB）
    this._eGraphics = scene.add.graphics();
    this._eGraphics.setScrollFactor(0);
    this._eGraphics.setDepth(150);
    this._eAlpha = 0;
    this._eTargetAlpha = 0;

    this._labels = [];
    this._eLabels = [];

    this.keyTab = scene.input.keyboard.addKey('TAB');
    this.keyE = scene.input.keyboard.addKey('E');

    // 外部数据源（由 GameScene 设置）
    this._signalSourceSystem = null;
    this._wormholeSystem = null;
  }

  /**
   * 设置信号源系统引用
   */
  setSignalSourceSystem(sys) {
    this._signalSourceSystem = sys;
  }

  /**
   * 设置虫洞系统引用
   */
  setWormholeSystem(sys) {
    this._wormholeSystem = sys;
  }

  update(dt) {
    // TAB 箭头（原有逻辑）
    const isTabDown = this.keyTab.isDown;
    this.targetAlpha = isTabDown ? 1 : 0;
    const fadeSpeed = isTabDown ? 8 : 2;
    this.alpha += (this.targetAlpha - this.alpha) * fadeSpeed * dt;
    this.alpha = Math.max(0, Math.min(1, this.alpha));

    this.graphics.clear();
    for (const l of this._labels) { if (l) l.setAlpha(0); }

    if (this.alpha >= 0.01) {
      this._drawArrows();
    }

    // E 键探测箭头（新逻辑）
    const isEDown = this.keyE.isDown;
    this._eTargetAlpha = isEDown ? 1 : 0;
    const eFadeSpeed = isEDown ? 8 : 2;
    this._eAlpha += (this._eTargetAlpha - this._eAlpha) * eFadeSpeed * dt;
    this._eAlpha = Math.max(0, Math.min(1, this._eAlpha));

    this._eGraphics.clear();
    for (const l of this._eLabels) { if (l) l.setAlpha(0); }

    if (this._eAlpha >= 0.01) {
      this._drawERetrofitArrows();
    }
  }

  /**
   * 绘制 TAB 箭头（原有逻辑：星门/星轨/空间站方向）
   */
  _drawArrows() {
    const cam = this.scene.cameras.main;
    const sw = cam.width;
    const sh = cam.height;
    const ship = this.physics.ship;
    const margin = 50;
    const a = this.alpha;
    const sx = ship.x, sy = ship.y;

    let labelIdx = 0;

    for (const body of this.physics.bodies) {
      if (body.type !== BODY_TYPES.STAR_GATE && body.type !== BODY_TYPES.STAR_TRAIL && body.type !== BODY_TYPES.SPACE_STATION) continue;

      // 环面最短路径 — 实际距离和方向
      const dx = wrapDelta(body.x - sx);
      const dy = wrapDelta(body.y - sy);
      const dist = Math.sqrt(dx * dx + dy * dy);

      let color, name;
      if (body.type === BODY_TYPES.STAR_TRAIL) {
        color = 0xaa44ff; name = '星轨';
      } else if (body.type === BODY_TYPES.SPACE_STATION) {
        color = 0x00ccaa; name = '空间站';
      } else {
        color = 0x44aaff; name = '星门';
      }

      // 屏幕内可见 — 在天体位置上方显示标签
      const halfViewW = cam.width / (2 * cam.zoom) + 30;
      const halfViewH = cam.height / (2 * cam.zoom) + 30;
      const onScreen = Math.abs(dx) < halfViewW && Math.abs(dy) < halfViewH;

      if (onScreen) {
        // 天体在屏幕上坐标
        const screenX = cam.width / 2 + dx * cam.zoom;
        const screenY = cam.height / 2 + dy * cam.zoom;

        // 标签放在天体上方
        if (!this._labels[labelIdx]) {
          this._labels[labelIdx] = this.scene.add.text(0, 0, '', {
            fontFamily: 'monospace',
            fontSize: '13px',
            color: '#' + color.toString(16).padStart(6, '0'),
          }).setScrollFactor(0).setDepth(151);
        }
        const label = this._labels[labelIdx];
        label.setText(name);
        label.setOrigin(0.5, 1);
        label.setX(Math.max(30, Math.min(sw - 30, screenX)));
        label.setY(Math.max(20, Math.min(sh - 10, screenY - body.radius * cam.zoom - 12)));
        label.setAlpha(a * 0.8);

        // 底部小圆点标记
        this.graphics.fillStyle(color, a * 0.5);
        this.graphics.fillCircle(
          Math.max(10, Math.min(sw - 10, screenX)),
          Math.max(10, Math.min(sh - 10, screenY)),
          3
        );

        labelIdx++;
        continue;
      }

      // 屏幕外 — 边缘箭头指示（仅远距离）
      if (dist < 200) continue;

      // 方向（基于环面坐标）
      const angle = Math.atan2(dy, dx);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const halfW = sw / 2 - margin;
      const halfH = sh / 2 - margin;

      // 投射到屏幕边缘
      let ax, ay;
      if (Math.abs(cos) * halfH > Math.abs(sin) * halfW) {
        ax = cos > 0 ? sw - margin : margin;
        ay = sh / 2 + sin * halfW / Math.abs(cos);
      } else {
        ax = sw / 2 + cos * halfH / Math.abs(sin);
        ay = sin > 0 ? sh - margin : margin;
      }
      ax = Math.max(margin, Math.min(sw - margin, ax));
      ay = Math.max(margin, Math.min(sh - margin, ay));

      // 三角箭头指向目标方向
      const ha = Math.atan2(sin, cos);
      const s = 9;
      const tipX = ax + cos * s;
      const tipY = ay + sin * s;
      const lx = ax + Math.cos(ha + 2.4) * s;
      const ly = ay + Math.sin(ha + 2.4) * s;
      const rx = ax + Math.cos(ha - 2.4) * s;
      const ry = ay + Math.sin(ha - 2.4) * s;

      this.graphics.lineStyle(1.5, color, a * 0.8);
      this.graphics.lineBetween(lx, ly, tipX, tipY);
      this.graphics.lineBetween(rx, ry, tipX, tipY);

      // 延伸线
      const tailX = ax - cos * 20;
      const tailY = ay - sin * 20;
      this.graphics.lineStyle(0.8, color, a * 0.3);
      this.graphics.lineBetween(ax - cos * 6, ay - sin * 6, tailX, tailY);

      // 标签
      if (!this._labels[labelIdx]) {
        this._labels[labelIdx] = this.scene.add.text(0, 0, '', {
          fontFamily: 'monospace',
          fontSize: '15px',
          color: '#' + color.toString(16).padStart(6, '0'),
        }).setScrollFactor(0).setDepth(151);
      }

      const label = this._labels[labelIdx];
      const distShow = dist >= 1000 ? (dist / 1000).toFixed(1) + 'k' : Math.round(dist);
      label.setText(`${name} ${distShow}`);
      label.setOrigin(0.5, 0.5);
      label.setX(tailX);
      label.setY(tailY - 7);
      if (tailX < 90) label.setOrigin(0, 0.5);
      else if (tailX > sw - 90) label.setOrigin(1, 0.5);
      else label.setOrigin(0.5, 0.5);
      label.setAlpha(a * 0.8);

      labelIdx++;
    }
  }

  /**
   * 绘制 E 键改装件探测箭头
   * 装备探索器时：紫色箭头指向虫洞
   * 探针箭头已移至 ProbeSystem（画在探针上）
   */
  _drawERetrofitArrows() {
    const equipped = GameState.equippedRetrofit;
    if (!equipped || equipped !== RETROFIT_TYPES.WORMHOLE) return;
    if (!this._wormholeSystem) return;

    const cam = this.scene.cameras.main;
    const sw = cam.width;
    const sh = cam.height;
    const ship = this.physics.ship;
    const margin = 50;
    const a = this._eAlpha;
    const sx = ship.x, sy = ship.y;

    const wh = this._wormholeSystem.wormhole;
    if (!wh || !wh.active) return;

    const targetX = wh.x;
    const targetY = wh.y;
    const color = 0xaa44ff;
    const name = '虫洞';

    const dx = wrapDelta(targetX - sx);
    const dy = wrapDelta(targetY - sy);
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 50) return;

    const angle = Math.atan2(dy, dx);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const halfW = sw / 2 - margin;
    const halfH = sh / 2 - margin;

    // 投射到屏幕边缘
    let ax, ay;
    if (Math.abs(cos) * halfH > Math.abs(sin) * halfW) {
      ax = cos > 0 ? sw - margin : margin;
      ay = sh / 2 + sin * halfW / Math.abs(cos);
    } else {
      ax = sw / 2 + cos * halfH / Math.abs(sin);
      ay = sin > 0 ? sh - margin : margin;
    }
    ax = Math.max(margin, Math.min(sw - margin, ax));
    ay = Math.max(margin, Math.min(sh - margin, ay));

    // 三角箭头
    const ha = Math.atan2(sin, cos);
    const s = 9;
    const tipX = ax + cos * s;
    const tipY = ay + sin * s;
    const lx = ax + Math.cos(ha + 2.4) * s;
    const ly = ay + Math.sin(ha + 2.4) * s;
    const rx = ax + Math.cos(ha - 2.4) * s;
    const ry = ay + Math.sin(ha - 2.4) * s;

    this._eGraphics.lineStyle(1.5, color, a * 0.8);
    this._eGraphics.lineBetween(lx, ly, tipX, tipY);
    this._eGraphics.lineBetween(rx, ry, tipX, tipY);

    // 延伸线
    const tailX = ax - cos * 20;
    const tailY = ay - sin * 20;
    this._eGraphics.lineStyle(0.8, color, a * 0.3);
    this._eGraphics.lineBetween(ax - cos * 6, ay - sin * 6, tailX, tailY);

    // 标签
    let eLabelIdx = 0;
    if (!this._eLabels[eLabelIdx]) {
      this._eLabels[eLabelIdx] = this.scene.add.text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '15px',
        color: '#' + color.toString(16).padStart(6, '0'),
      }).setScrollFactor(0).setDepth(151);
    }

    const label = this._eLabels[eLabelIdx];
    const distShow = dist >= 1000 ? (dist / 1000).toFixed(1) + 'k' : Math.round(dist);
    label.setText(`${name} ${distShow}`);
    label.setOrigin(0.5, 0.5);
    label.setX(tailX);
    label.setY(tailY - 7);
    if (tailX < 90) label.setOrigin(0, 0.5);
    else if (tailX > sw - 90) label.setOrigin(1, 0.5);
    else label.setOrigin(0.5, 0.5);
    label.setAlpha(a * 0.8);
  }
}
