import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, CONTOUR_BG_COLOR } from './Constants.js';
import BootScene from '../scenes/BootScene.js';
import GameScene from '../scenes/GameScene.js';

const GameConfig = {
  type: Phaser.AUTO,
  width: CANVAS_WIDTH,
  height: CANVAS_HEIGHT,
  backgroundColor: CONTOUR_BG_COLOR,
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: 0 },
      debug: false,
    },
  },
  scene: [BootScene, GameScene],
};

export default GameConfig;
