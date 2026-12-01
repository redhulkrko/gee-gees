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
    this.makeStandInsForMissingPictures();
    this.makeHorseAnimations();

    // Which scene to open, from the end of the address:
    //   ?test    - the animation test scene (check frame numbers)
    //   ?layout  - the layout editor (line up the track, fences and finish line)
    //   nothing  - the lobby (the waiting room), for a normal game
    const address = new URLSearchParams(window.location.search);
    if (address.has('test')) this.scene.start('AnimationTestScene');
    else if (address.has('layout')) this.scene.start('LayoutScene');
    else this.scene.start('LobbyScene');
  }

  // If any pictures didn't load (e.g. not added yet), draw simple stand-ins
  // so the game still works for testing. Real pictures are used when they exist.
  makeStandInsForMissingPictures() {
    const missing = [];

    for (let number = 0; number < config.files.numberOfHorseSheets; number++) {
      if (!this.textures.exists('geegee' + number)) {
        this.drawStandInHorse(number);
        missing.push(config.files.horse.replace('{n}', number));
      }
    }

    // Fence: a brown block. Grass: green with a dark stripe. Finish line: a white bar
    if (!this.textures.exists('fence')) { this.drawBlock('fence', 40, 60, 0x8b5a2b); missing.push(config.files.fence); }
    if (!this.textures.exists('track')) { this.drawGrass(); missing.push(config.files.track); }
    if (!this.textures.exists('finishLine')) { this.drawBlock('finishLine', 30, 400, 0xffffff); missing.push(config.files.finishLine); }

    // Remember what's missing, so the lobby can mention it
    this.registry.set('missingPictures', missing);
    if (missing.length) console.warn('Using stand-ins for missing pictures:\n' + missing.join('\n'));
  }

  // Draws a stand-in horse sheet: a coloured blob in every frame, with the
  // frame number on it. Jump frames are drawn higher, fall frames lower.
  //   number - which horse (0-19); each gets its own colour
  drawStandInHorse(number) {
    const { width, height } = config.files.horseFrameSize;
    const allFrames = Object.values(config.animations).flatMap(animation => animation.frames);
    const frameCount = Math.max(...allFrames) + 1;
    const columns = 7;
    const rows = Math.ceil(frameCount / columns);

    // A blank canvas big enough for every frame
    const canvas = this.textures.createCanvas('standIn' + number, width * columns, height * rows);
    const pen = canvas.getContext();
    const colour = `hsl(${number * 18}, 70%, 55%)`;

    for (let frame = 0; frame < frameCount; frame++) {
      const left = (frame % columns) * width;
      const top = Math.floor(frame / columns) * height;

      // Lift for jump frames, drop for fall frames
      let lift = 0;
      if (config.animations.jump.frames.includes(frame) && frame !== 1 && frame !== 4) lift = 40;
      if (config.animations.fall.frames.includes(frame)) lift = -30;

      const middleX = left + width / 2;
      const bodyY = top + height * 0.55 - lift;

      // Legs (they swap position every other frame, so it looks like running)
      pen.strokeStyle = '#333333';
      pen.lineWidth = 8;
      const stride = frame % 2 === 0 ? 20 : -20;
      pen.beginPath();
      pen.moveTo(middleX - 40, bodyY); pen.lineTo(middleX - 40 + stride, bodyY + 60);
      pen.moveTo(middleX + 40, bodyY); pen.lineTo(middleX + 40 - stride, bodyY + 60);
      pen.stroke();

      // Body and head
      pen.fillStyle = colour;
      pen.beginPath(); pen.ellipse(middleX, bodyY, 75, 35, 0, 0, Math.PI * 2); pen.fill();
      pen.beginPath(); pen.ellipse(middleX + 80, bodyY - 35, 25, 18, 0, 0, Math.PI * 2); pen.fill();

      // The frame number
      pen.fillStyle = '#ffffff';
      pen.font = 'bold 22px Arial';
      pen.textAlign = 'center';
      pen.fillText(String(frame), middleX, bodyY + 8);
    }

    canvas.refresh();

    // Turn the canvas into a sheet Phaser can cut into frames, named like the real one
    this.textures.addSpriteSheet('geegee' + number, canvas.getSourceImage(), { frameWidth: width, frameHeight: height });
  }

  // Draws a plain coloured rectangle picture
  //   name - what to call it, e.g. 'fence'
  drawBlock(name, width, height, colour) {
    const pen = this.add.graphics();
    pen.fillStyle(colour).fillRect(0, 0, width, height);
    pen.generateTexture(name, width, height);
    pen.destroy();
  }

  // Draws stand-in grass: green, with a darker stripe so you can see it scroll
  drawGrass() {
    const pen = this.add.graphics();
    pen.fillStyle(0x3a8a3a).fillRect(0, 0, 64, config.track.pictureHeight);
    pen.fillStyle(0x2f702f).fillRect(0, 0, 6, config.track.pictureHeight);
    pen.generateTexture('track', 64, config.track.pictureHeight);
    pen.destroy();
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
