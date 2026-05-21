/**
 * WormholeRenderer — draws all visuals for the WormholeSpaceScene.
 * Extracted from WormholeSpaceScene for separation of concerns.
 */
import { drawArrowhead } from '../core/MathUtils.js';
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  WORMHOLE_TREASURE_SEARCH_TIME,
  COLOR_SHIP,
} from '../core/Constants.js';

export default class WormholeRenderer {
  constructor(scene) {
    this.scene = scene;

    // Edge graphics
    this.edgeGfx = scene.add.graphics();
    this.edgeGfx.setDepth(1);

    // Exit wormhole graphics
    this.exitGfx = scene.add.graphics();
    this.exitGfx.setDepth(4);

    // Treasure graphics
    this.treasureGfx = scene.add.graphics();
    this.treasureGfx.setDepth(4);

    // Probe arrow graphics (screen-space)
    this.probeGfx = scene.add.graphics();
    this.probeGfx.setScrollFactor(0);
    this.probeGfx.setDepth(150);

    // Collection progress graphics
    this.collectGfx = scene.add.graphics();
    this.collectGfx.setDepth(10);

    // Ship graphics
    this.shipGraphics = scene.add.graphics();
    this.shipGraphics.setDepth(5);

    // Map overlay graphics (screen-space)
    this.mapGfx = scene.add.graphics();
    this.mapGfx.setScrollFactor(0);
    this.mapGfx.setDepth(250);
  }

  /**
   * Draw the shrinking edge (red dashed circle).
   */
  drawEdge(worldCenter, edgeRadius) {
    this.edgeGfx.clear();

    const segments = 60;
    const dashAngle = (Math.PI * 2) / segments;

    for (let i = 0; i < segments; i += 2) {
      const startA = i * dashAngle;
      const endA = (i + 1) * dashAngle;

      const alpha = 0.4 + Math.sin(Date.now() * 0.003 + i * 0.3) * 0.15;
      this.edgeGfx.lineStyle(2, 0xff4444, alpha);
      this.edgeGfx.beginPath();
      this.edgeGfx.arc(worldCenter.x, worldCenter.y, edgeRadius, startA, endA, false);
      this.edgeGfx.strokePath();
    }

    // Inner warning ring
    this.edgeGfx.lineStyle(1, 0xff4444, 0.15);
    this.edgeGfx.strokeCircle(worldCenter.x, worldCenter.y, edgeRadius - 30);
  }

  /**
   * Draw the exit wormhole (bright green double arcs).
   */
  drawExitWormhole(exitWormhole, time) {
    this.exitGfx.clear();
    const ex = exitWormhole.x;
    const ey = exitWormhole.y;
    const color = 0x44ffaa;
    const r = 20;
    const gap = 25;
    const pulse = 0.7 + Math.sin(time * 0.004) * 0.2;

    // Top arc
    this.exitGfx.lineStyle(2, color, pulse);
    this.exitGfx.beginPath();
    this.exitGfx.arc(ex, ey - gap, r, Math.PI, 0, false);
    this.exitGfx.strokePath();

    // Bottom arc
    this.exitGfx.beginPath();
    this.exitGfx.arc(ex, ey + gap, r, 0, Math.PI, false);
    this.exitGfx.strokePath();

    // Center glow
    this.exitGfx.fillStyle(color, pulse * 0.2);
    this.exitGfx.fillCircle(ex, ey, 8);
    this.exitGfx.fillStyle(0xffffff, pulse * 0.3);
    this.exitGfx.fillCircle(ex, ey, 3);
  }

  /**
   * Draw treasures (gold sparkle, only if discovered or near).
   */
  drawTreasures(treasures, ship, time) {
    this.treasureGfx.clear();

    for (const t of treasures) {
      if (t.collected) continue;

      const dx = t.x - ship.x;
      const dy = t.y - ship.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Discover treasure when close enough
      if (dist < 200) {
        t.discovered = true;
      }

      if (!t.discovered) continue;

      // Gold sparkle
      const pulse = 0.5 + Math.sin(time * 0.005 + t.x * 0.01) * 0.4;
      this.treasureGfx.fillStyle(0xffcc33, pulse);
      this.treasureGfx.fillCircle(t.x, t.y, 4);

      // Sparkle ring
      this.treasureGfx.lineStyle(1, 0xffcc33, pulse * 0.4);
      this.treasureGfx.strokeCircle(t.x, t.y, 8 + Math.sin(time * 0.003) * 3);
    }
  }

  /**
   * Draw probe arrows (E key): green=exit, gold=nearest treasure.
   */
  drawProbeArrows(ship, exitWormhole, treasures, probeAlpha, cam) {
    this.probeGfx.clear();
    if (probeAlpha < 0.01) return;

    const a = probeAlpha;

    // Green arrow to exit
    this.drawSingleArrow(
      ship, exitWormhole.x, exitWormhole.y,
      0x44ffaa, a, cam
    );

    // Gold arrow to nearest uncollected treasure
    let nearestDist = Infinity;
    let nearestT = null;
    for (const t of treasures) {
      if (t.collected) continue;
      const dx = t.x - ship.x;
      const dy = t.y - ship.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestT = t;
      }
    }

    if (nearestT) {
      this.drawSingleArrow(ship, nearestT.x, nearestT.y, 0xffcc33, a, cam);
    }
  }

  /**
   * Draw a single direction arrow on screen edge.
   */
  drawSingleArrow(ship, targetX, targetY, color, alpha, cam) {
    const sw = cam.width;
    const sh = cam.height;
    const margin = 50;
    const sx = ship.x;
    const sy = ship.y;

    const dx = targetX - sx;
    const dy = targetY - sy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 30) return;

    const angle = Math.atan2(dy, dx);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const halfW = sw / 2 - margin;
    const halfH = sh / 2 - margin;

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

    const ha = Math.atan2(sin, cos);
    const s = 9;
    const tipX = ax + cos * s;
    const tipY = ay + sin * s;
    const lx = ax + Math.cos(ha + 2.4) * s;
    const ly = ay + Math.sin(ha + 2.4) * s;
    const rx = ax + Math.cos(ha - 2.4) * s;
    const ry = ay + Math.sin(ha - 2.4) * s;

    this.probeGfx.lineStyle(1.5, color, alpha * 0.8);
    this.probeGfx.lineBetween(lx, ly, tipX, tipY);
    this.probeGfx.lineBetween(rx, ry, tipX, tipY);

    const tailX = ax - cos * 20;
    const tailY = ay - sin * 20;
    this.probeGfx.lineStyle(0.8, color, alpha * 0.3);
    this.probeGfx.lineBetween(ax - cos * 6, ay - sin * 6, tailX, tailY);
  }

  /**
   * Draw collection progress bar.
   */
  drawCollectProgress(treasures, collecting, collectTargetIndex, collectProgress) {
    this.collectGfx.clear();
    if (!collecting || collectTargetIndex < 0) return;

    const t = treasures[collectTargetIndex];
    if (!t) return;

    const progress = Math.min(collectProgress / WORMHOLE_TREASURE_SEARCH_TIME, 1);
    const radius = 25;

    // Background ring
    this.collectGfx.lineStyle(3, 0x333333, 0.5);
    this.collectGfx.strokeCircle(t.x, t.y, radius);

    // Progress arc
    const endAngle = -Math.PI / 2 + progress * Math.PI * 2;
    this.collectGfx.lineStyle(3, 0xffcc33, 0.9);
    this.collectGfx.beginPath();
    this.collectGfx.arc(t.x, t.y, radius, -Math.PI / 2, endAngle, false);
    this.collectGfx.strokePath();
  }

  /**
   * Draw the ship (arrow shape with velocity trail and glow).
   */
  drawShip(ship, time) {
    this.shipGraphics.clear();
    this.shipGraphics.setAlpha(1); // Reset alpha from edge hit blink

    const x = ship.x;
    const y = ship.y;
    const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    const angle = speed > 1 ? Math.atan2(ship.vy, ship.vx) : -Math.PI / 2;
    const size = 8;

    // Arrow shape
    this.shipGraphics.fillStyle(COLOR_SHIP, 1);
    this.shipGraphics.fillTriangle(
      x + Math.cos(angle) * size,
      y + Math.sin(angle) * size,
      x + Math.cos(angle + 2.5) * size * 0.7,
      y + Math.sin(angle + 2.5) * size * 0.7,
      x + Math.cos(angle - 2.5) * size * 0.7,
      y + Math.sin(angle - 2.5) * size * 0.7
    );

    // Velocity trail
    if (speed > 10) {
      const trailLen = Math.min(speed * 0.3, 30);
      this.shipGraphics.lineStyle(1, COLOR_SHIP, 0.3);
      this.shipGraphics.lineBetween(
        x, y,
        x - Math.cos(angle) * trailLen,
        y - Math.sin(angle) * trailLen
      );
    }

    // Glow
    if (speed > 30) {
      this.shipGraphics.fillStyle(COLOR_SHIP, 0.1);
      this.shipGraphics.fillCircle(x, y, 10);
    }
  }

  /**
   * Draw minimap overlay.
   */
  drawMap(ship, exitWormhole, treasures, edgeRadius, mapVisible) {
    this.mapGfx.clear();
    if (!mapVisible) return;

    const mapSize = 160;
    const mapX = CANVAS_WIDTH - mapSize - 14;
    const mapY = CANVAS_HEIGHT - mapSize - 14;
    const scale = mapSize / (edgeRadius * 2.5);
    const centerX = mapX + mapSize / 2;
    const centerY = mapY + mapSize / 2;

    // Background
    this.mapGfx.fillStyle(0x000000, 0.7);
    this.mapGfx.fillRect(mapX, mapY, mapSize, mapSize);
    this.mapGfx.lineStyle(1, 0x334455, 0.8);
    this.mapGfx.strokeRect(mapX, mapY, mapSize, mapSize);

    // Edge circle (red)
    this.mapGfx.lineStyle(1, 0xff4444, 0.6);
    this.mapGfx.strokeCircle(centerX, centerY, edgeRadius * scale);

    // Exit wormhole (green)
    const ex = centerX + exitWormhole.x * scale;
    const ey = centerY + exitWormhole.y * scale;
    this.mapGfx.fillStyle(0x44ffaa, 0.9);
    this.mapGfx.fillCircle(ex, ey, 3);

    // Treasures (gold, only discovered)
    for (const t of treasures) {
      if (t.collected || !t.discovered) continue;
      const tx = centerX + t.x * scale;
      const ty = centerY + t.y * scale;
      this.mapGfx.fillStyle(0xffcc33, 0.8);
      this.mapGfx.fillCircle(tx, ty, 2);
    }

    // Ship (white)
    const sx = centerX + ship.x * scale;
    const sy = centerY + ship.y * scale;
    this.mapGfx.fillStyle(0xffffff, 1);
    this.mapGfx.fillCircle(sx, sy, 2);
  }

  destroy() {
    if (this.edgeGfx) { this.edgeGfx.destroy(); this.edgeGfx = null; }
    if (this.exitGfx) { this.exitGfx.destroy(); this.exitGfx = null; }
    if (this.treasureGfx) { this.treasureGfx.destroy(); this.treasureGfx = null; }
    if (this.probeGfx) { this.probeGfx.destroy(); this.probeGfx = null; }
    if (this.collectGfx) { this.collectGfx.destroy(); this.collectGfx = null; }
    if (this.shipGraphics) { this.shipGraphics.destroy(); this.shipGraphics = null; }
    if (this.mapGfx) { this.mapGfx.destroy(); this.mapGfx = null; }
  }
}
