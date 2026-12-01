import config from '../config.js';

// Makes walk/run/jump/fall for every spritesheet, named like "enemy1-run".
// Skips (with a console warning) any sheet that didn't load, or any range
// that finds no frames, so a missing file can't crash the game.
export function createAnimations(scene, sheetKeys) {
  sheetKeys.forEach(key => {
    if (!scene.textures.exists(key)) {
      console.warn(`Spritesheet "${key}" didn't load. Check its path in config.js sheets.`);
      return;
    }

    Object.entries(config.animations).forEach(([name, anim]) => {
      const animKey = key + '-' + name;
      if (scene.anims.exists(animKey)) return;

      const frames = scene.anims.generateFrameNumbers(key, { start: anim.start, end: anim.end });

      if (frames.length === 0) {
        console.warn(`"${animKey}" found no frames (${anim.start}-${anim.end}). Check frame size and numbers in config.js.`);
        return;
      }

      scene.anims.create({
        key: animKey,
        frames,
        frameRate: anim.frameRate,
        repeat: anim.repeat
      });
    });
  });
}
