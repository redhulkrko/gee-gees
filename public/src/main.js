// ============================================================
// START HERE
// This file starts the game. It tells Phaser how big the game is,
// how to fit it on the screen, and which scenes to use.
// A "scene" is one screen of the game (like a level).
// ============================================================

import config from './config.js';
import LoadingScene from './scenes/LoadingScene.js';
import LobbyScene from './scenes/LobbyScene.js';
import RaceScene from './scenes/RaceScene.js';
import AnimationTestScene from './scenes/AnimationTestScene.js';
import LayoutScene from './scenes/LayoutScene.js';
import Playground from './editor/Playground.js';   // made in Phaser Editor

new Phaser.Game({
  type: Phaser.AUTO,              // let Phaser pick the best way to draw
  width: config.width,
  height: config.height,
  backgroundColor: '#000000',
  pixelArt: true,                 // keeps small pixel pictures sharp instead of blurry when made bigger
  scale: {
    mode: Phaser.Scale.FIT,               // stretch to fit the screen, keeping the shape
    autoCenter: Phaser.Scale.CENTER_BOTH  // and put it in the middle
  },
  // All the scenes. The first one in the list runs first:
  //   Loading -> Lobby (waiting room) -> Race -> back to Lobby
  //   AnimationTest is only used when the address ends with ?test
  //   Layout is only used when the address ends with ?layout
  //   Playground (made in Phaser Editor) is only used when it ends with ?playground
  scene: [LoadingScene, LobbyScene, RaceScene, AnimationTestScene, LayoutScene, Playground]
});
