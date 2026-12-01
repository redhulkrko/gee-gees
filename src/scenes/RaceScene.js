// ============================================================
// RACE SCENE
// Runs the whole race. The race goes through these sections:
//
//   trot -> firstFurlong -> midRace -> lastFurlong -> finished
//
// The camera "follows" the horses: the grass, fences and finish line
// scroll left, and the horses only move left/right on screen by how
// much faster or slower they are than everyone else.
// ============================================================

import config from '../config.js';
import Horse from '../objects/Horse.js';

export default class RaceScene extends Phaser.Scene {
  constructor() {
    // 'RaceScene' is the name other code uses to find this scene
    super('RaceScene');
  }

  // create() runs once, automatically, when the scene starts.
  // Sets everything up and starts the trot.
  create() {
    const { track } = config;

    this.raceSection = 'trot';       // which part of the race we're in
    this.grassSpeed = 0;             // how fast the grass is scrolling right now (px/s)
    this.targetGrassSpeed = this.grassSpeedFor('trot');   // the speed it's gradually changing towards
    this.fences = [];                // fences currently on the screen
    this.fencesAddedSoFar = 0;       // how many fences have appeared so far
    this.finishLine = null;          // the finish line picture, once it appears
    this.finishingOrder = [];        // horse numbers, in the order they finished
    this.finishingOrderShown = false;

    // The grass. A "tileSprite" repeats a picture over and over,
    // so we can scroll it forever by moving the picture inside it.
    this.grass = this.add.tileSprite(0, 0, this.scale.width / track.pictureScale, track.pictureHeight, 'track')
      .setOrigin(0)                     // position it by its top-left corner
      .setScale(track.pictureScale)     // draw it bigger
      .setDepth(-1);                    // behind everything

    this.createRunners();

    // Every decisionInterval ms, all the horses decide what to do next
    this.time.addEvent({
      delay: config.race.decisionInterval,
      loop: true,
      callback: this.horsesMakeDecisions,
      callbackScope: this
    });

    // After the trot, start the race
    this.time.delayedCall(config.race.trotTime, this.startRace, [], this);
  }

  // Works out the grass scroll speed (px/s) for a section of the race
  grassSpeedFor(section) {
    return config.baseScrollSpeed * config.raceSections[section].trackSpeed;
  }

  // =====================================================
  // SETTING UP
  // =====================================================

  // Picks random horses and puts them on the track
  createRunners() {
    const { numberOfRunners, track, files } = config;

    // Every horse number whose picture loaded: [0, 1, 2 ... 19]
    const allHorseNumbers = [];
    for (let number = 0; number < files.numberOfHorseSheets; number++) {
      if (this.textures.exists('geegee' + number)) allHorseNumbers.push(number);
    }

    // How many run today (random), then pick that many at random
    const howMany = Math.min(
      Phaser.Math.Between(numberOfRunners.min, numberOfRunners.max),
      allHorseNumbers.length
    );
    const chosenNumbers = Phaser.Utils.Array.Shuffle(allHorseNumbers).slice(0, howMany);

    // Make each horse
    this.horses = chosenNumbers.map(number => {
      // Start off the left of the screen, at a random spot up/down the track
      const startX = Phaser.Math.Between(-800, -200);
      const laneY = Phaser.Math.Between(track.top, track.bottom);
      const horse = new Horse(this, number, startX, laneY);

      // Slowly trot it onto the screen to its starting spot.
      // A "tween" smoothly changes a value (here, x) over time.
      this.tweens.add({
        targets: horse,
        x: Phaser.Math.Between(500, 900),           // where it ends up
        duration: Phaser.Math.Between(9000, 14000), // how long it takes
        delay: 3000,                                // wait before setting off
        ease: 'Sine.easeInOut'                      // start and finish gently
      });

      return horse;
    });

    console.log(`${howMany} runners`);
  }

  // =====================================================
  // RACE FLOW
  // =====================================================

  // The race starts!
  startRace() {
    console.log("And they're off!");

    this.grassSpeed = config.baseScrollSpeed * config.startingTrackSpeed;
    this.changeRaceSection('firstFurlong');
    this.horses.forEach(horse => horse.startRacing());

    this.waitThenAddFence();
  }

  // Moves to a new part of the race, e.g. changeRaceSection('midRace').
  // Sets the new grass speed and makes the horses' legs go faster.
  changeRaceSection(section) {
    this.raceSection = section;
    this.targetGrassSpeed = this.grassSpeedFor(section);

    const legSpeed = config.raceSections[section].legSpeed;
    if (legSpeed) {
      this.horses.forEach(horse => horse.setSectionLegSpeed(legSpeed));
    }
  }

  // Waits, then adds the next fence.
  // The gaps before the last two fences are different.
  waitThenAddFence() {
    const { race } = config;
    let wait = Phaser.Math.Between(race.timeBetweenFences.min, race.timeBetweenFences.max);

    if (this.fencesAddedSoFar === race.numberOfFences - 2) wait = race.timeBeforeSecondLastFence;
    if (this.fencesAddedSoFar === race.numberOfFences - 1) wait = race.timeBeforeLastFence;

    this.time.delayedCall(wait, this.addFence, [], this);
  }

  // Puts a new fence just off the right of the screen (it scrolls in with the grass)
  addFence() {
    const { race, fence } = config;

    const newFence = this.add.image(this.scale.width + 200, fence.heightOnScreen, 'fence')
      .setScale(fence.size)
      .setDepth(3);   // behind the horses

    this.fences.push(newFence);
    this.fencesAddedSoFar++;
    console.log(`Fence ${this.fencesAddedSoFar} of ${race.numberOfFences}`);

    // After certain fences, the race moves to its next section (a bit later)
    if (this.fencesAddedSoFar === race.midRaceStartsAfterFence) {
      this.time.delayedCall(race.sectionChangeDelay, () => this.changeRaceSection('midRace'));
    }
    if (this.fencesAddedSoFar === race.numberOfFences - 2) {
      this.time.delayedCall(race.sectionChangeDelay, () => this.changeRaceSection('lastFurlong'));
    }

    // More fences to come? Otherwise, the finish line is next
    if (this.fencesAddedSoFar < race.numberOfFences) {
      this.waitThenAddFence();
    } else {
      this.time.delayedCall(race.timeToFinishLine, this.addFinishLine, [], this);
    }
  }

  // Puts the finish line just off the right of the screen
  addFinishLine() {
    const { finishLine } = config;

    this.finishLine = this.add.image(this.scale.width + 200, finishLine.heightOnScreen, 'finishLine')
      .setScale(finishLine.size)
      .setDepth(2);
  }

  // =====================================================
  // EVERY FRAME
  // =====================================================

  // update() runs automatically EVERY frame (about 60 times a second).
  //   time  - how long the game has been running (ms)
  //   delta - how long since the last frame (ms)
  update(time, delta) {
    const secondsPassed = delta / 1000;

    // Gradually change the grass speed towards the target speed
    const difference = this.targetGrassSpeed - this.grassSpeed;
    this.grassSpeed += difference * Math.min(1, config.speedChangeSmoothness * secondsPassed);

    // How far everything on the ground moves this frame
    const distance = this.grassSpeed * secondsPassed;

    // Scroll the grass picture
    this.grass.tilePositionX += distance / config.track.pictureScale;

    // Move the fences, and remove any that have gone off the left edge
    this.fences.forEach(fence => fence.x -= distance);
    this.fences = this.fences.filter(fence => {
      if (fence.x > -fence.displayWidth) return true;   // still on screen: keep it
      fence.destroy();                                  // gone: delete it
      return false;
    });

    // Move the finish line
    if (this.finishLine) this.finishLine.x -= distance;

    // Move every horse. Remove any that have dropped off the left edge
    // (fallen, hurt or retired horses)
    [...this.horses].forEach(horse => {
      horse.moveEachFrame(secondsPassed, this.grassSpeed);

      const offTheLeftEdge = horse.x < -400;
      const outOfTheRace = horse.status !== 'trotting' && !horse.isStillRacing();
      if (offTheLeftEdge && outOfTheRace) this.removeHorse(horse);
    });

    this.checkForJumps();
    this.checkForFinishers();
  }

  // Any racing horse that has reached a fence it hasn't jumped yet, jumps it
  checkForJumps() {
    // Bad luck is switched off once only a few horses are left
    const allowBadLuck = this.horsesStillRacing().length > config.jumpChances.minHorsesLeft;

    this.fences.forEach(fence => {
      this.horsesStillRacing().forEach(horse => {
        const distanceToFence = fence.x - horse.x;           // positive = the fence is in front
        const jumpDistance = config.fence.jumpDistance * horse.scaleX;

        const alreadyJumpedIt = horse.lastFenceJumped === fence;
        const closeEnough = distanceToFence > 0 && distanceToFence < jumpDistance;

        if (!alreadyJumpedIt && closeEnough) {
          horse.jumpFence(fence, allowBadLuck);
        }
      });
    });
  }

  // Any racing horse that the finish line has reached has finished
  checkForFinishers() {
    if (!this.finishLine) return;   // no finish line yet

    this.horsesStillRacing().forEach(horse => {
      if (horse.x < this.finishLine.x) return;   // not there yet

      horse.crossFinishLine();
      this.finishingOrder.push(horse.number);

      // The winner! Slow everything down
      if (this.finishingOrder.length === 1) {
        console.log(`Winner: horse ${horse.number}`);
        this.changeRaceSection('finished');
      }
    });

    // Once nobody is still racing, show the finishing order (just once)
    const everyoneDone = this.raceSection === 'finished' && this.horsesStillRacing().length === 0;
    if (everyoneDone && !this.finishingOrderShown) {
      this.finishingOrderShown = true;
      console.log('Finishing order (horse numbers):', this.finishingOrder.join(', '));
    }
  }

  // =====================================================
  // DECISION TIME (every config.race.decisionInterval ms)
  // =====================================================

  // All the horses decide on a new speed and direction.
  // This happens less often than every frame, so horses stick with a
  // speed for a moment instead of jittering about.
  horsesMakeDecisions() {
    if (this.raceSection === 'trot') return;   // nothing to decide before the race

    const racers = this.horsesStillRacing();

    this.horses.forEach(horse => horse.decideWhatToDo(this.raceSection));
    racers.forEach(horse => horse.moveAwayFromNeighbours(racers));

    this.keepLeaderOnScreen(racers);
  }

  // Keeps the race on screen:
  //  - If the leader gets too far right (or left), pull EVERY horse back (or forward).
  //    The further out the leader is, the harder the pull.
  //  - Gives a push to any horse about to drop off the left edge.
  //   racers - the horses still racing
  keepLeaderOnScreen(racers) {
    if (racers.length === 0 || this.raceSection === 'finished') return;

    const screenWidth = this.scale.width;
    const { keepLeaderOnScreenPull, catchUpPush } = config.horse;

    // The leader is whoever is furthest right
    const leaderX = Math.max(...racers.map(horse => horse.x));

    // Where the leader should be, as a fraction of the screen width.
    // 0.8 = 80% of the way across. On the home straight the leader is kept nearer the middle.
    const [lowest, highest] = this.raceSection === 'lastFurlong' ? [0.5, 0.6] : [0.8, 0.85];

    // How far outside that zone the leader is (0 if inside it)
    let howFarOut = 0;
    if (leaderX < screenWidth * lowest) howFarOut = screenWidth * lowest - leaderX;
    if (leaderX > screenWidth * highest) howFarOut = screenWidth * highest - leaderX;

    racers.forEach(horse => {
      horse.forwardSpeed += howFarOut * keepLeaderOnScreenPull;
      if (horse.x < 100) horse.forwardSpeed += catchUpPush;
    });
  }

  // =====================================================
  // HELPERS
  // =====================================================

  // Returns a list of the horses that are still racing
  horsesStillRacing() {
    return this.horses.filter(horse => horse.isStillRacing());
  }

  // Takes a horse out of the race completely
  removeHorse(horseToRemove) {
    this.horses = this.horses.filter(horse => horse !== horseToRemove);
    horseToRemove.destroy();
  }
}
