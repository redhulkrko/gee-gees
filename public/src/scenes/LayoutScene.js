// ============================================================
// LAYOUT EDITOR
// A place to line things up WITHOUT running a race.
// Open the game with ?layout on the end of the address to come here.
//
// It shows the grass, a fence, the finish line and three horses
// (at the back, middle and front of the track), all standing still.
//
//   - Pick a setting with the number keys (or TAB)
//   - Change it with UP / DOWN (hold SHIFT for bigger steps)
//   - You see the change straight away
//   - Press C to copy the new numbers, then paste them into config.js
//
// Changes here are NOT saved by themselves: refreshing the page goes
// back to what's in config.js. Copy them into config.js to keep them.
// ============================================================

import config from '../config.js';
import Horse from '../objects/Horse.js';

// The settings you can change here.
//   label - what it's called on screen
//   group - which part of config.js it lives in (e.g. 'fence')
//   name  - its name in that part (e.g. 'size')
//   step  - how much one press of UP / DOWN changes it
const SETTINGS = [
  { label: 'Track: far edge (top)',      group: 'track',      name: 'top',            step: 5 },
  { label: 'Track: near edge (bottom)',  group: 'track',      name: 'bottom',         step: 5 },
  { label: 'Horse size at the back',     group: 'track',      name: 'smallestSize',   step: 0.05 },
  { label: 'Horse size at the front',    group: 'track',      name: 'biggestSize',    step: 0.05 },
  { label: 'Grass picture size',         group: 'track',      name: 'pictureScale',   step: 0.05 },
  { label: 'Fence size',                 group: 'fence',      name: 'size',           step: 0.02 },
  { label: 'Fence height on screen',     group: 'fence',      name: 'heightOnScreen', step: 5 },
  { label: 'Fence jump distance',        group: 'fence',      name: 'jumpDistance',   step: 5 },
  { label: 'Finish line size',           group: 'finishLine', name: 'size',           step: 0.05 },
  { label: 'Finish line height',         group: 'finishLine', name: 'heightOnScreen', step: 5 }
];

// Where the fence and finish line stand, left to right
const FENCE_X = 1150;
const FINISH_X = 1650;

export default class LayoutScene extends Phaser.Scene {
  constructor() {
    super('LayoutScene');
  }

  // Runs when the editor opens, and again every time a setting changes
  // (the easiest way to show the change is to redraw everything)
  create() {
    const { width } = this.scale;
    const { track, fence, finishLine } = config;

    // Which setting is picked. Kept in the "registry" (Phaser's shared notepad)
    // so it's remembered when the scene redraws
    this.picked = this.registry.get('layoutPicked') || 0;

    // ----- The grass, exactly as in the race -----
    this.add.tileSprite(0, 0, width / track.pictureScale, track.pictureHeight, 'track')
      .setOrigin(0)
      .setScale(track.pictureScale)
      .setDepth(-1);

    // ----- Guide lines -----
    // Blue = far edge, red = near edge: the horses' feet stay between these
    const lines = this.add.graphics().setDepth(5000);
    lines.lineStyle(3, 0x4fc3f7).lineBetween(0, track.top, width, track.top);
    lines.lineStyle(3, 0xff6666).lineBetween(0, track.bottom, width, track.bottom);
    this.add.text(10, track.top - 30, 'far edge (top)', smallText('#4fc3f7')).setDepth(5000);
    this.add.text(10, track.bottom + 6, 'near edge (bottom)', smallText('#ff6666')).setDepth(5000);

    // ----- The fence and finish line, as in the race -----
    this.add.image(FENCE_X, fence.heightOnScreen, 'fence').setScale(fence.size).setDepth(3);
    this.add.image(FINISH_X, finishLine.heightOnScreen, 'finishLine').setScale(finishLine.size).setDepth(2);

    // ----- Three horses: back, middle, front -----
    // You can also drag them up and down with the mouse to try other spots
    const middle = (track.top + track.bottom) / 2;
    const horses = [track.top, middle, track.bottom].map((laneY, i) => {
      const horse = new Horse(this, this.horseNumber(i), 700 + i * 60, laneY);
      horse.playAnimation('gallop');
      return horse;
    });

    // Yellow marks in front of the fence: where a horse at the back / front starts its jump
    const marks = this.add.graphics().setDepth(5000);
    marks.fillStyle(0xffe066);
    for (const laneY of [track.top, track.bottom]) {
      const size = laneY === track.top ? track.smallestSize : track.biggestSize;
      marks.fillRect(FENCE_X - fence.jumpDistance * size - 3, laneY - 30, 6, 30);
    }

    this.letHorsesBeDragged(horses);
    this.showPanel();
    this.setUpKeys();
  }

  // Picks a horse picture for the 3 test horses (the first ones that exist)
  horseNumber(i) {
    const numbers = [];
    for (let n = 0; n < config.files.numberOfHorseSheets; n++) {
      if (this.textures.exists('geegee' + n)) numbers.push(n);
    }
    return numbers[i % numbers.length];
  }

  // Lets you drag horses up and down with the mouse to see their size anywhere
  letHorsesBeDragged(horses) {
    horses.forEach(horse => this.input.setDraggable(horse.setInteractive()));

    this.input.on('drag', (pointer, horse, dragX, dragY) => {
      horse.laneY = Phaser.Math.Clamp(dragY, config.track.top, config.track.bottom);
      horse.x = dragX;
      horse.updateSizeAndLayer();
    });
  }

  // The list of settings in the top left, with the picked one highlighted
  showPanel() {
    const lines = SETTINGS.map((setting, i) => {
      const value = config[setting.group][setting.name];
      const pointer = i === this.picked ? '>' : ' ';
      const key = i < 9 ? i + 1 : 0;
      return `${pointer} ${key}  ${setting.label.padEnd(26)} ${round(value)}`;
    });

    // A dark box behind the panel (sized to fit once the text is made)
    const box = this.add.rectangle(10, 10, 660, 100, 0x000000, 0.75).setOrigin(0).setDepth(9000);

    // Each piece of text goes just below the one before it
    const title = this.add.text(25, 20, 'LAYOUT EDITOR', smallText('#ffe066', 26)).setDepth(9001);
    const list = this.add.text(25, title.y + title.height + 10, lines.join('\n'), smallText('#ffffff', 20, 6)).setDepth(9001);
    const help = this.add.text(25, list.y + list.height + 14,
      '1-9, 0 or TAB: pick   UP/DOWN: change (SHIFT = x10)\nC: copy numbers for config.js   Drag horses with the mouse',
      smallText('#bbbbbb', 16, 4)).setDepth(9001);

    // Message area (e.g. "Copied!")
    this.message = this.add.text(25, help.y + help.height + 10, '', smallText('#4cff6a', 18)).setDepth(9001);

    // Make the dark box tall enough for everything
    box.setSize(660, this.message.y + 40 - 10);
  }

  // What each key does
  setUpKeys() {
    this.input.keyboard.on('keydown', event => {
      // 1-9 and 0 pick a setting (0 = the 10th)
      const number = parseInt(event.key, 10);
      if (!isNaN(number)) {
        const index = number === 0 ? 9 : number - 1;
        if (index < SETTINGS.length) this.pick(index);
        return;
      }

      switch (event.code) {
        case 'Tab':
          event.preventDefault();   // stop the browser moving focus
          this.pick((this.picked + 1) % SETTINGS.length);
          break;

        case 'ArrowUp':
          this.change(event.shiftKey ? 10 : 1);
          break;

        case 'ArrowDown':
          this.change(event.shiftKey ? -10 : -1);
          break;

        case 'KeyC':
          this.copyNumbers();
          break;
      }
    });
  }

  // Picks a setting and redraws
  pick(index) {
    this.registry.set('layoutPicked', index);
    this.scene.restart();
  }

  // Changes the picked setting by a number of steps (+ = bigger, - = smaller) and redraws
  change(steps) {
    const setting = SETTINGS[this.picked];
    const group = config[setting.group];
    group[setting.name] = round(group[setting.name] + setting.step * steps);
    this.scene.restart();
  }

  // Copies the current numbers, written the way config.js wants them,
  // so you can paste them straight in
  copyNumbers() {
    const { track, fence, finishLine } = config;
    const text = [
      `// track:`,
      `top: ${track.top},`,
      `bottom: ${track.bottom},`,
      `smallestSize: ${track.smallestSize},`,
      `biggestSize: ${track.biggestSize},`,
      `pictureScale: ${track.pictureScale},`,
      ``,
      `// fence:`,
      `size: ${fence.size},`,
      `heightOnScreen: ${fence.heightOnScreen},`,
      `jumpDistance: ${fence.jumpDistance}`,
      ``,
      `// finishLine:`,
      `finishLine: { size: ${finishLine.size}, heightOnScreen: ${finishLine.heightOnScreen} },`
    ].join('\n');

    console.log('Layout numbers for config.js:\n' + text);

    // Copy to the clipboard (works on https or localhost)
    navigator.clipboard?.writeText(text)
      .then(() => this.message.setText('Copied! Paste into config.js (also in the browser console)'))
      .catch(() => this.message.setText('Couldn\'t copy: the numbers are in the browser console (F12)'));
  }
}

// Rounds to 2 decimal places, so 0.1 + 0.2 shows as 0.3, not 0.30000000000000004
function round(value) {
  return Math.round(value * 100) / 100;
}

// A simple text style
function smallText(color, size = 20, gap = 0) {
  return { fontFamily: 'monospace', fontSize: size + 'px', color, lineSpacing: gap };
}
