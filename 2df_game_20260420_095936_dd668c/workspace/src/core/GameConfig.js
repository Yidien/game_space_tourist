import Phaser from 'phaser';
import { CANVAS_WIDTH, CANVAS_HEIGHT, CONTOUR_BG_COLOR } from './Constants.js';
import BootScene from '../scenes/BootScene.js';
import GameScene from '../scenes/GameScene.js';
import WormholeSpaceScene from '../scenes/WormholeSpaceScene.js';

const GameConfig = {
  type: Phaser.AUTO,
  width: CANVAS_WIDTH,
  height: CANVAS_HEIGHT,
  backgroundColor: CONTOUR_BG_COLOR,
  parent: 'game-container',
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: 0 },
      debug: false,
    },
  },
  scene: [BootScene, GameScene, WormholeSpaceScene],
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
};

export default GameConfig;
