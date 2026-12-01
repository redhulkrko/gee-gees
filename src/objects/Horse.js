// ============================================================
// HORSE
// One horse in the race. It's a Phaser "Sprite" (a picture that
// can animate), plus extra info and actions of its own.
//
// How movement works:
// The camera follows the race, so the grass scrolls past.
// A horse's "forwardSpeed" is how fast it moves ON SCREEN compared with
// the grass: positive = pulling ahead, negative = dropping back.
//
// What a horse can be doing (its "status"):
//   'trotting'     - before the race starts
//   'running'      - racing normally
//   'secondWind'   - racing, with a burst of speed on the home straight
//   'pulledMuscle' - hurt, slowly drops back off the screen
//   'retired'      - given up, quickly drops back off the screen
//   'fallen'       - fell at a fence, the grass carries it off the screen
//   'finished'     - crossed the finish line
// ============================================================

import config from '../config.js';

// Short names for the settings this file uses a lot
const settings = config.horse;
const chances = config.jumpChances;

export default class Horse extends Phaser.GameObjects.Sprite {

  // Runs once, when a new horse is made.
  //   scene  - the race it belongs to
  //   number - which horse it is (0-19), which picks its picture
  //   x      - where it starts, left to right
  //   laneY  - where it starts, up and down the track
  constructor(scene, number, x, laneY) {
    super(scene, x, laneY, 'geegee' + number);
    scene.add.existing(this);      // put it on the screen

    this.number = number;                    // which horse (0-19)
    this.sheetName = 'geegee' + number;      // name of its picture sheet

    // Position the horse by its FEET (bottom middle), so it
    // shrinks and grows from the ground, not from its middle
    this.setOrigin(0.5, 1);

    this.laneY = laneY;          // how far down the screen its feet are (its spot on the track)
    this.forwardSpeed = 0;       // speed left/right on screen (see the note at the top)
    this.upDownSpeed = 0;        // speed up/down the track
    this.status = 'trotting';    // what it's doing (see the list at the top)
    this.lastFenceJumped = null; // remembers the last fence, so it only jumps each fence once

    // Each horse's legs move at a slightly different speed, so they don't all look the same
    this.personalLegSpeed = Phaser.Math.FloatBetween(...settings.legSpeedRange);
    this.sectionLegSpeed = 1;    // extra leg speed for the current part of the race

    this.playAnimation('trot');
    this.updateSizeAndLayer();
  }

  // Is this horse still racing? (Not hurt, fallen, retired or finished)
  isStillRacing() {
    return this.status === 'running' || this.status === 'secondWind';
  }

  // Plays one of its animations, e.g. playAnimation('gallop').
  // speed: 1 = normal, 2 = twice as fast
  playAnimation(name, speed = 1) {
    this.play(this.sheetName + '-' + name);
    this.anims.timeScale = this.personalLegSpeed * speed;
  }

  // Called when the race moves into a new section, to make the legs go faster
  setSectionLegSpeed(speed) {
    this.sectionLegSpeed = speed;

    // Only change it now if it's mid-gallop (not mid-jump, for example)
    const isGalloping = this.anims.currentAnim?.key === this.sheetName + '-gallop';
    if (this.isStillRacing() && isGalloping) {
      this.anims.timeScale = this.personalLegSpeed * speed;
    }
  }

  // Called when the race starts
  startRacing() {
    this.status = 'running';
    this.forwardSpeed = Phaser.Math.Between(-10, 10);

    // Stop the "trot up to the start" movement if it's still going
    this.scene.tweens.killTweensOf(this);

    // Start galloping after a tiny random wait, so they don't all start at the same moment
    const wait = Phaser.Math.Between(0, 5) * 85;
    this.scene.time.delayedCall(wait, () => this.playAnimation('gallop', this.sectionLegSpeed));
  }

  // Called every "decision time" (config.race.decisionInterval).
  // The horse picks a new speed depending on what it's doing.
  //   raceSection - which part of the race it is, e.g. 'lastFurlong'
  decideWhatToDo(raceSection) {
    switch (this.status) {

      case 'pulledMuscle':
        this.forwardSpeed -= settings.pulledMuscleSlowdown;   // slowly drop back
        break;

      case 'retired':
        this.forwardSpeed -= settings.retiringSlowdown;       // quickly drop back
        break;

      case 'finished':
        this.forwardSpeed *= 0.7;   // gradually come to a stop
        break;

      case 'running':
      case 'secondWind': {
        // Speed up or slow down at random (50/50).
        // If it's nearly still, change by less (it's harder to get going)
        const change = Math.abs(this.forwardSpeed) < 25 ? settings.speedChange / 2 : settings.speedChange;
        const speedUp = Math.random() < 0.5;
        this.forwardSpeed += speedUp ? change : -change;

        // Second wind: extra speed on the home straight
        if (this.status === 'secondWind' && raceSection === 'lastFurlong') {
          this.forwardSpeed += settings.secondWindBoost;
        }

        // Don't let it get too fast or too slow
        this.forwardSpeed = Phaser.Math.Clamp(this.forwardSpeed, settings.slowestSpeed, settings.fastestSpeed);

        // Wander up or down the track a little, at random
        this.upDownSpeed = Phaser.Math.Between(-settings.maxUpDownSpeed, settings.maxUpDownSpeed);
        break;
      }
    }
  }

  // If another horse is too close, move up or down, away from it.
  //   otherHorses - the horses to check against
  moveAwayFromNeighbours(otherHorses) {
    for (const other of otherHorses) {
      if (other === this) continue;   // don't check against itself

      const distanceAcross = Math.abs(other.x - this.x);
      const distanceUpDown = other.laneY - this.laneY;   // positive = the other horse is lower down

      const tooCloseAcross = distanceAcross < settings.personalSpaceWidth * this.scaleX;
      const tooCloseUpDown = Math.abs(distanceUpDown) < settings.personalSpaceHeight * this.scaleX;

      if (tooCloseAcross && tooCloseUpDown) {
        // Move the opposite way to the other horse
        this.upDownSpeed = distanceUpDown > 0 ? -settings.moveAwaySpeed : settings.moveAwaySpeed;
        return;
      }
    }
  }

  // The horse has reached a fence: jump it, then roll the dice for good or bad luck.
  //   fence        - the fence it's jumping
  //   allowBadLuck - false when only a few horses are left, so nobody else drops out
  jumpFence(fence, allowBadLuck) {
    this.lastFenceJumped = fence;
    this.playAnimation('jump');

    // When the jump animation ends, either fall over or carry on galloping
    this.once('animationcomplete', () => {
      if (this.status === 'fallen') {
        this.playAnimation('fall');
      } else if (this.isStillRacing()) {
        this.playAnimation('gallop', this.sectionLegSpeed);
      }
    });

    // Fall?
    if (allowBadLuck && Math.random() < chances.fall) {
      this.status = 'fallen';
      this.upDownSpeed = 0;
      console.log(`Horse ${this.number} fell`);
      return;
    }

    // Stumble (lose lots of speed), or land and pick a random new speed
    if (Math.random() < chances.stumble) {
      this.forwardSpeed = Phaser.Math.Between(-100, -10);
    } else {
      this.forwardSpeed = Phaser.Math.Between(-30, 50);
    }

    // Some luck that happens a little later
    const pastMiddle = this.x > 900;
    const nearTheBack = this.x < 300;

    if (allowBadLuck && pastMiddle && Math.random() < chances.pulledMuscle) {
      this.changeStatusLater('pulledMuscle', 'pulled a muscle');
    } else if (allowBadLuck && Math.random() < chances.retire) {
      this.changeStatusLater('retired', 'retired');
    } else if (nearTheBack && Math.random() < chances.secondWind) {
      this.changeStatusLater('secondWind', 'got a second wind');
    }
  }

  // Waits a random time, then changes the horse's status
  // (as long as it's still racing by then).
  //   newStatus - e.g. 'retired'
  //   message   - what to write in the console
  changeStatusLater(newStatus, message) {
    const wait = Phaser.Math.Between(...chances.badLuckDelay);

    this.scene.time.delayedCall(wait, () => {
      // Skip if the horse has gone, stopped racing, or already has this status
      if (!this.active || !this.isStillRacing() || this.status === newStatus) return;

      this.status = newStatus;
      console.log(`Horse ${this.number} ${message}`);

      // A retiring horse's legs slow down a bit
      if (newStatus === 'retired') this.anims.timeScale = this.personalLegSpeed * 0.9;
    });
  }

  // Called when the horse crosses the finish line
  crossFinishLine() {
    this.status = 'finished';
    this.upDownSpeed = 0;
    this.playAnimation('trot', 1.4);   // a fast trot (a canter)...

    // ...then a normal trot after 8 seconds
    this.scene.time.delayedCall(8000, () => {
      if (this.active) this.playAnimation('trot');
    });
  }

  // Called EVERY frame (about 60 times a second) to actually move the horse.
  //   secondsPassed - time since the last frame, in seconds (about 0.016)
  //   grassSpeed    - how fast the grass is scrolling right now
  moveEachFrame(secondsPassed, grassSpeed) {
    // A fallen horse isn't moving, so it slides left with the grass
    if (this.status === 'fallen') {
      this.forwardSpeed = -grassSpeed;
    }

    // Move left/right: speed x time = distance
    this.x += this.forwardSpeed * secondsPassed;

    // Move up/down, turning back if it reaches the edge of the track
    const { top, bottom } = config.track;
    this.laneY += this.upDownSpeed * secondsPassed;

    if (this.laneY < top || this.laneY > bottom) {
      this.laneY = Phaser.Math.Clamp(this.laneY, top, bottom);   // put it back inside
      this.upDownSpeed *= -1;                                     // and turn it around
    }

    // Horses that have finished stay on screen
    if (this.status === 'finished') {
      this.x = Phaser.Math.Clamp(this.x, 100, config.width - 100);
    }

    this.updateSizeAndLayer();
  }

  // Makes the horse look further away or closer, depending on laneY:
  //   - SIZE: higher up the track = smaller
  //   - LAYER: lower down the screen = drawn in front of the others
  updateSizeAndLayer() {
    const { top, bottom, smallestSize, biggestSize } = config.track;

    // How far down the track it is: 0 = right at the back, 1 = right at the front
    const howFarDown = (this.laneY - top) / (bottom - top);

    this.setScale(Phaser.Math.Linear(smallestSize, biggestSize, howFarDown));
    this.y = this.laneY;
    this.setDepth(this.laneY);   // "depth" = drawing layer. Bigger number = in front
  }
}
