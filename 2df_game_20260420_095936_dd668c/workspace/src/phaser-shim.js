/**
 * Phaser ES module shim.
 * Phaser UMD build loaded via <script> tag sets window.Phaser.
 * This shim re-exports it for `import Phaser from 'phaser'` to work.
 */
const Phaser = window.Phaser;
export default Phaser;
