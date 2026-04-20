import Phaser from 'phaser';
import { SCENE_BOOT, SCENE_GAME } from '../core/Constants.js';

/**
 * BootScene — entry point. No external assets to load; starts GameScene immediately.
 * Add preload() asset loading here only if your game requires it.
 */
export default class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENE_BOOT });
  }

  create() {
    this.scene.start(SCENE_GAME);
  }
}
