// ============================================================
// ANIMATION TEST SCENE
// A testing area for getting the frame numbers right.
// Open the game with ?test on the end of the address to come here.
//
// Shows one horse big, and underneath, the WHOLE picture sheet with
// every frame numbered:
//   - frames used by the current animation have a blue box
//   - the frame showing right now has a yellow box
//
// Change the frame lists in config.js (animations), save, and the
// page reloads with your changes.
// ============================================================

import config from '../config.js';

// The keyboard controls, shown in the top right
const HELP = [
  'CONTROLS',
  '1-4      trot / gallop / jump / fall',
  'S / A    next / previous horse',
  'SPACE    pause / play',
  '← →      step one frame',
  '↑ ↓      faster / slower',
  'R        restart animation',
  'L        go to the lobby'
];

export default class AnimationTestScene extends Phaser.Scene {
  constructor() {
    super('AnimationTestScene');
  }

  // Runs when the scene opens
  create() {
    const { width } = this.scale;

    // Every horse sheet that loaded, e.g. ['geegee0', 'geegee1', ...]
    this.sheetNames = [];
    for (let number = 0; number < config.files.numberOfHorseSheets; number++) {
      if (this.textures.exists('geegee' + number)) this.sheetNames.push('geegee' + number);
    }

    this.animationNames = Object.keys(config.animations);   // ['trot', 'gallop', 'jump', 'fall']
    this.sheetIndex = 0;                                     // which sheet we're looking at
    this.animationName = this.animationNames[0];             // which animation is playing
    this.speed = 1;                                          // 1 = normal speed

    this.cameras.main.setBackgroundColor('#3a3a3a');   // grey

    const textStyle = { fontFamily: 'monospace', fontSize: '26px', color: '#ffffff', lineSpacing: 8 };
    this.infoText = this.add.text(30, 30, '', { ...textStyle, wordWrap: { width: 1050 } });
    this.add.text(width - 30, 30, HELP.join('\n'), { ...textStyle, color: '#bbbbbb' }).setOrigin(1, 0);

    // No horse pictures at all? Say so and stop
    if (this.sheetNames.length === 0) {
      this.infoText.setText("No horse pictures found.\nCheck the horses (geegee0, geegee1...) in public/assets/asset-pack.json");
      return;
    }

    // The test horse, drawn big
    this.horse = this.add.sprite(width / 2, 330, this.sheetNames[0]).setScale(2);

    // Everything to do with the picture sheet goes in here, so it can be cleared
    this.sheetLayer = this.add.container(0, 0);

    this.setUpKeys();
    this.showSheet();
    this.playAnimation();
  }

  // The name of the sheet we're looking at, e.g. 'geegee3'
  get sheetName() {
    return this.sheetNames[this.sheetIndex];
  }

  // What each key does
  setUpKeys() {
    this.input.keyboard.on('keydown', event => {
      const anims = this.horse.anims;

      // 1-4: pick an animation
      const number = parseInt(event.key, 10);
      if (number >= 1 && number <= this.animationNames.length) {
        this.animationName = this.animationNames[number - 1];
        this.showSheet();
        this.playAnimation();
        return;
      }

      switch (event.code) {
        case 'KeyS':   // next horse
          this.sheetIndex = (this.sheetIndex + 1) % this.sheetNames.length;
          this.showSheet();
          this.playAnimation();
          break;

        case 'KeyA':   // previous horse
          this.sheetIndex = (this.sheetIndex - 1 + this.sheetNames.length) % this.sheetNames.length;
          this.showSheet();
          this.playAnimation();
          break;

        case 'Space':   // pause / play
          if (anims.isPaused) anims.resume();
          else anims.pause();
          break;

        case 'ArrowRight':   // one frame forward
          anims.pause();
          anims.nextFrame();
          break;

        case 'ArrowLeft':   // one frame back
          anims.pause();
          anims.previousFrame();
          break;

        case 'ArrowUp':   // faster
          this.speed = Math.min(this.speed + 0.25, 4);
          anims.timeScale = this.speed;
          break;

        case 'ArrowDown':   // slower
          this.speed = Math.max(this.speed - 0.25, 0.25);
          anims.timeScale = this.speed;
          break;

        case 'KeyR':   // start the animation again
          this.playAnimation();
          break;

        case 'KeyL':   // go to the lobby
          this.scene.start('LobbyScene');
          break;
      }
    });
  }

  // Plays the chosen animation on the chosen horse, always looping
  // (so jump and fall don't stop after one go)
  playAnimation() {
    const key = this.sheetName + '-' + this.animationName;
    if (!this.anims.exists(key)) return;

    this.horse.play({ key, repeat: -1 });
    this.horse.anims.timeScale = this.speed;
  }

  // Draws the whole picture sheet with a numbered grid
  showSheet() {
    this.sheetLayer.removeAll(true);   // clear the old one

    const picture = this.textures.get(this.sheetName).getSourceImage();
    const frameWidth = config.files.horseFrameSize.width;
    const frameHeight = config.files.horseFrameSize.height;
    const columns = Math.floor(picture.width / frameWidth);
    const totalFrames = this.textures.get(this.sheetName).frameTotal - 1;   // minus Phaser's hidden extra frame

    // Shrink the sheet to fit in the bottom part of the screen
    const top = 560;
    const fitWidth = (this.scale.width - 60) / picture.width;
    const fitHeight = (this.scale.height - top - 20) / picture.height;
    const scale = Math.min(fitWidth, fitHeight, 1);
    const left = (this.scale.width - picture.width * scale) / 2;

    // Dark backing, then the sheet on top
    this.sheetLayer.add(this.add.rectangle(left, top, picture.width * scale, picture.height * scale, 0x222222).setOrigin(0));
    this.sheetLayer.add(this.add.image(left, top, this.sheetName, '__BASE').setOrigin(0).setScale(scale));

    const grid = this.add.graphics();
    this.sheetLayer.add(grid);

    const framesInAnimation = config.animations[this.animationName].frames;

    for (let frame = 0; frame < totalFrames; frame++) {
      const x = left + (frame % columns) * frameWidth * scale;
      const y = top + Math.floor(frame / columns) * frameHeight * scale;

      // Thin white box around every frame; thick blue box if this animation uses it
      const used = framesInAnimation.includes(frame);
      grid.lineStyle(used ? 4 : 1, used ? 0x4fc3f7 : 0xffffff, used ? 1 : 0.35);
      grid.strokeRect(x, y, frameWidth * scale, frameHeight * scale);

      // The frame number in the corner
      this.sheetLayer.add(this.add.text(x + 3, y + 3, String(frame), {
        fontFamily: 'monospace', fontSize: '18px', color: '#ffffff', backgroundColor: 'rgba(0,0,0,0.6)'
      }));
    }

    // The yellow box that follows the frame being shown
    this.highlight = this.add.rectangle(0, 0, frameWidth * scale, frameHeight * scale).setOrigin(0).setStrokeStyle(4, 0xffe066);
    this.sheetLayer.add(this.highlight);

    // Remember the layout, so update() can move the yellow box
    this.layout = { left, top, scale, columns, frameWidth, frameHeight };
  }

  // Runs every frame: moves the yellow box and updates the info text
  update() {
    if (!this.horse) return;

    const frameNumber = Number(this.horse.frame.name);
    const { left, top, scale, columns, frameWidth, frameHeight } = this.layout;

    this.highlight.setPosition(
      left + (frameNumber % columns) * frameWidth * scale,
      top + Math.floor(frameNumber / columns) * frameHeight * scale
    );

    const settings = config.animations[this.animationName];
    this.infoText.setText([
      `Horse:      ${this.sheetName}`,
      `Animation:  ${this.animationName}`,
      `Frames:     ${settings.frames.join(', ')}`,
      `Showing:    frame ${frameNumber}`,
      `Speed:      ${settings.frameRate} per second x ${this.speed.toFixed(2)}`,
      this.horse.anims.isPaused ? '(PAUSED)' : ''
    ].join('\n'));
  }
}
