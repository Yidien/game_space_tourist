import {
  PLAYER_SPEED, PLAYER_JUMP_VELOCITY,
  COLOR_PLAYER,
} from '../core/Constants.js';
import EventBus from '../core/EventBus.js';

/**
 * Player entity — example template.
 * Wraps a Phaser physics sprite with basic movement.
 * AI should adapt or replace this for the specific game.
 *
 * Visual options:
 *   - Graphics API: scene.add.rectangle / graphics.fillRect (used by default)
 *   - PixelArtRenderer: createPhaserTexture(scene, 'player', SPRITE_DATA, 4)
 *     then scene.physics.add.image(x, y, 'player')
 */
export default class Player {
  constructor(scene, x, y) {
    this.scene = scene;
    this.sprite = scene.add.rectangle(x, y, 32, 48, COLOR_PLAYER);
    scene.physics.add.existing(this.sprite);
    this.sprite.body.setCollideWorldBounds(true);
    this._cursors = scene.input.keyboard.createCursorKeys();
    this._wasd = scene.input.keyboard.addKeys('W,A,S,D');
  }

  update() {
    const body = this.sprite.body;
    const onGround = body.blocked.down;

    if (this._cursors.left.isDown || this._wasd.A.isDown) {
      body.setVelocityX(-PLAYER_SPEED);
    } else if (this._cursors.right.isDown || this._wasd.D.isDown) {
      body.setVelocityX(PLAYER_SPEED);
    } else {
      body.setVelocityX(0);
    }

    if ((this._cursors.up.isDown || this._wasd.W.isDown) && onGround) {
      body.setVelocityY(PLAYER_JUMP_VELOCITY);
      EventBus.emit('player:jumped');
    }
  }

  get x() { return this.sprite.x; }
  get y() { return this.sprite.y; }

  destroy() {
    this.sprite.destroy();
  }
}
