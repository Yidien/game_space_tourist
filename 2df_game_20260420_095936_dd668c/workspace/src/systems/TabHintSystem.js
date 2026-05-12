import { CANVAS_WIDTH, CANVAS_HEIGHT, TAB_HINT_DURATION } from '../core/Constants.js';

/**
 * TabHintSystem — 极简 TAB 提示
 * 屏幕中央偏上，一行大字加粗，缓慢闪烁，5 秒后消失
 */
export default class TabHintSystem {
  constructor(scene) {
    this.scene = scene;
    this._destroyed = false;
    this._timer = 0;

    const cx = CANVAS_WIDTH / 2;
    const cy = CANVAS_HEIGHT * 0.28;

    this._text = scene.add.text(cx, cy, '按 TAB 显示导航', {
      fontFamily: 'monospace',
      fontSize: '28px',
      color: '#00ffcc',
      fontStyle: 'bold',
    });
    this._text.setOrigin(0.5);
    this._text.setScrollFactor(0);
    this._text.setDepth(251);
    this._text.setAlpha(0);
  }

  update(dt) {
    if (this._destroyed) return;
    this._timer += dt;

    // 缓慢闪烁：sin 周期约 1.5 秒
    const blink = 0.5 + Math.sin(this._timer * 2.0) * 0.4;
    // 整体淡出：5 秒后开始消失
    const fade = this._timer > TAB_HINT_DURATION - 1
      ? Math.max(0, 1 - (this._timer - (TAB_HINT_DURATION - 1)))
      : 1;
    this._text.setAlpha(blink * fade);

    if (this._timer >= TAB_HINT_DURATION) {
      this._destroy();
    }
  }

  _destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    if (this._text) { this._text.destroy(); this._text = null; }
  }

  isDone() { return this._destroyed; }
}
