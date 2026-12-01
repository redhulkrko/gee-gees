// ============================================================
// LOADING SCENE
// Runs first. Loads all the pictures, makes the animations,
// then opens the lobby.
// ============================================================

import config from '../config.js';

export default class LoadingScene extends Phaser.Scene {
  constructor() {
    // 'LoadingScene' is the name other code uses to find this scene
    super('LoadingScene');
  }

  // preload() runs first, automatically. Anything loaded here is
  // ready to use by the time create() runs.
  preload() {
    const { files } = config;

    // Size of one picture in a horse sheet, so Phaser can cut the sheet up
    const frameSize = {
      frameWidth: files.horseFrameSize.width,
      frameHeight: files.horseFrameSize.height
    };

    // Load every horse sheet. Each gets a name: 'geegee0', 'geegee1' ...
    for (let number = 0; number < files.numberOfHorseSheets; number++) {
      const filePath = files.horse.replace('{n}', number);
      this.load.spritesheet('geegee' + number, filePath, frameSize);
    }

    // Load the other pictures, each with a name to use later
    this.load.image('fence', files.fence);
    this.load.image('track', files.track);
    this.load.image('finishLine', files.finishLine);
  }

  // create() runs automatically once everything has loaded
  create() {
    this.makeHorseAnimations();

    // Add ?test to the end of the address to open the animation test scene.
    // Otherwise, go to the lobby (the waiting room)
    const testing = new URLSearchParams(window.location.search).has('test');
    this.scene.start(testing ? 'AnimationTestScene' : 'LobbyScene');
  }

  // Makes trot / gallop / jump / fall for every horse.
  // They're named like 'geegee3-gallop' (horse 3's gallop).
  makeHorseAnimations() {
    for (let number = 0; number < config.files.numberOfHorseSheets; number++) {
      const sheetName = 'geegee' + number;

      // Skip any horse whose picture didn't load
      if (!this.textures.exists(sheetName)) continue;

      // Go through each animation listed in config.js
      for (const [animationName, settings] of Object.entries(config.animations)) {
        this.anims.create({
          key: sheetName + '-' + animationName,
          frames: this.anims.generateFrameNumbers(sheetName, { frames: settings.frames }),
          frameRate: settings.frameRate,
          repeat: settings.repeat
        });
      }
    }
  }
}
