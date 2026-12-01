import config from '../config.js';

// A testing area for getting animation frame numbers right.
// Open the game with ?test on the end of the address to come here.
//
// Shows one sprite large, plus the whole spritesheet with every frame
// numbered and the current frame highlighted in yellow.

const HELP = [
  'CONTROLS',
  '1-4      walk / run / jump / fall',
  'S        next spritesheet',
  'SPACE    pause / play',
  '← →      step one frame',
  '↑ ↓      faster / slower',
  'L        loop on / off',
  'R        restart animation',
  'G        go to the race'
];

export default class AnimationTestScene extends Phaser.Scene {
  constructor() {
    super('AnimationTestScene');
  }

  create() {
    const { width } = this.scale;

    this.sheetKeys = config.sheets.map(sheet => sheet.key);
    this.animNames = Object.keys(config.animations);   // walk, run, jump, fall
    this.sheetIndex = 0;
    this.animName = this.animNames[0];
    this.loop = true;
    this.speed = 1;

    this.cameras.main.setBackgroundColor('#3a3a3a');

    // The test sprite, drawn big
    this.sprite = this.add.sprite(width / 2, 340, this.currentSheet).setScale(8);

    const textStyle = { fontFamily: 'monospace', fontSize: '26px', color: '#ffffff', lineSpacing: 8 };
    this.info = this.add.text(30, 30, '', textStyle);
    this.add.text(width - 30, 30, HELP.join('\n'), { ...textStyle, color: '#bbbbbb' }).setOrigin(1, 0);

    // The full spritesheet goes in here
    this.sheetLayer = this.add.container(0, 0);
    this.highlight = this.add.rectangle(0, 0, 10, 10)
      .setOrigin(0)
      .setStrokeStyle(4, 0xffff00)
      .setDepth(10);

    this.setupKeys();
    this.showSheet();
    this.playCurrent();
  }

  get currentSheet() {
    return this.sheetKeys[this.sheetIndex];
  }

  setupKeys() {
    this.input.keyboard.on('keydown', event => {
      const anims = this.sprite.anims;

      // 1-4: pick an animation
      const number = parseInt(event.key, 10);
      if (number >= 1 && number <= this.animNames.length) {
        this.animName = this.animNames[number - 1];
        this.playCurrent();
        return;
      }

      switch (event.code) {
        case 'KeyS':
          this.sheetIndex = (this.sheetIndex + 1) % this.sheetKeys.length;
          this.showSheet();
          this.playCurrent();
          break;

        case 'Space':
          if (anims.isPaused) anims.resume();
          else anims.pause();
          break;

        case 'ArrowRight':
          anims.pause();
          anims.nextFrame();
          break;

        case 'ArrowLeft':
          anims.pause();
          anims.previousFrame();
          break;

        case 'ArrowUp':
          this.speed = Math.min(this.speed + 0.25, 4);
          anims.timeScale = this.speed;
          break;

        case 'ArrowDown':
          this.speed = Math.max(this.speed - 0.25, 0.25);
          anims.timeScale = this.speed;
          break;

        case 'KeyL':
          this.loop = !this.loop;
          this.playCurrent();
          break;

        case 'KeyR':
          this.playCurrent();
          break;

        case 'KeyG':
          this.scene.start('GameScene');
          break;
      }
    });
  }

  // Play the chosen animation on the chosen sheet
  playCurrent() {
    const key = this.currentSheet + '-' + this.animName;
    const settings = config.animations[this.animName];

    this.sprite.anims.stop();
    this.sprite.setTexture(this.currentSheet, 0);

    // Missing sheet or no frames in range: show the message instead of playing
    if (!this.anims.exists(key)) return;

    this.sprite.play({ key, repeat: this.loop ? -1 : settings.repeat });
    this.sprite.anims.timeScale = this.speed;
  }

  // Draw the whole spritesheet with a numbered grid
  showSheet() {
    this.sheetLayer.removeAll(true);
    this.sheetLayout = null;

    const sheet = this.currentSheet;
    const texture = this.textures.get(sheet);

    if (!this.textures.exists(sheet) || texture.key === '__MISSING') {
      this.sheetLayer.add(this.add.text(30, 640, `Couldn't load "${sheet}". Check its path in config.js`, {
        fontFamily: 'monospace', fontSize: '26px', color: '#ff6666'
      }));
      return;
    }

    const source = texture.getSourceImage();
    const fw = config.frame.width;
    const fh = config.frame.height;
    const cols = Math.floor(source.width / fw);
    const total = texture.frameTotal - 1;   // minus Phaser's hidden '__BASE' frame

    // Fit the sheet into the bottom area of the screen
    const top = 640;
    const maxW = this.scale.width - 60;
    const maxH = this.scale.height - top - 30;
    const scale = Math.min(maxW / source.width, maxH / source.height, 8);
    const x0 = (this.scale.width - source.width * scale) / 2;

    const backing = this.add.rectangle(x0, top, source.width * scale, source.height * scale, 0x222222).setOrigin(0);
    const image = this.add.image(x0, top, sheet, '__BASE').setOrigin(0).setScale(scale);
    const grid = this.add.graphics().lineStyle(1, 0xffffff, 0.35);
    this.sheetLayer.add([backing, image, grid]);

    const fontSize = Phaser.Math.Clamp(Math.floor(fw * scale / 3), 12, 24);

    for (let i = 0; i < total; i++) {
      const x = x0 + (i % cols) * fw * scale;
      const y = top + Math.floor(i / cols) * fh * scale;

      grid.strokeRect(x, y, fw * scale, fh * scale);

      this.sheetLayer.add(this.add.text(x + 2, y + 2, String(i), {
        fontFamily: 'monospace',
        fontSize: fontSize + 'px',
        color: '#ffffff',
        backgroundColor: 'rgba(0,0,0,0.6)'
      }));
    }

    this.sheetLayout = { x0, top, scale, cols, fw, fh };
  }

  update() {
    const anim = this.sprite.anims.currentAnim;
    const settings = config.animations[this.animName];
    const frameNumber = Number(this.sprite.frame.name);

    // Move the yellow box to the frame being shown
    if (this.sheetLayout && !isNaN(frameNumber)) {
      const { x0, top, scale, cols, fw, fh } = this.sheetLayout;
      this.highlight.setVisible(true);
      this.highlight.setPosition(x0 + (frameNumber % cols) * fw * scale, top + Math.floor(frameNumber / cols) * fh * scale);
      this.highlight.setSize(fw * scale, fh * scale);
    } else {
      this.highlight.setVisible(false);
    }

    const key = this.currentSheet + '-' + this.animName;
    const frameCount = anim ? anim.frames.length : 0;
    const expected = settings.end - settings.start + 1;
    let warning = '';

    if (!this.textures.exists(this.currentSheet)) {
      warning = `\n⚠ "${this.currentSheet}" didn't load - check its path in config.js`;
    } else if (!this.anims.exists(key)) {
      warning = `\n⚠ No frames found for ${settings.start}-${settings.end} - check frame size/numbers`;
    } else if (frameCount < expected) {
      warning = `\n⚠ Only ${frameCount} of ${expected} frames found - check start/end`;
    }

    this.info.setText([
      `Sheet:      ${this.currentSheet}`,
      `Animation:  ${this.animName}`,
      `config.js:  frames ${settings.start}-${settings.end} at ${settings.frameRate} fps`,
      `Showing:    frame ${isNaN(frameNumber) ? '-' : frameNumber}`,
      `Speed:      x${this.speed.toFixed(2)}`,
      `Loop:       ${this.loop ? 'on' : 'off'}${this.sprite.anims.isPaused ? '   (PAUSED)' : ''}`
    ].join('\n') + warning);
  }
}
