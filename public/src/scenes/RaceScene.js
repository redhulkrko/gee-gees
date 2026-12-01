// ============================================================
// RACE SCENE
// Runs the whole race. The race goes through these sections:
//
//   trot -> firstFurlong -> midRace -> lastFurlong -> finished
//
// The camera "follows" the horses: the grass, fences and finish line
// scroll left, and the horses only move left/right on screen by how
// much faster or slower they are than everyone else.
//
// Players' phones send BOOST and JUMP presses here, and this scene
// sends news back to the phones (jumps, falls, finishing places).
// ============================================================

import config from '../config.js';
import Horse from '../objects/Horse.js';
import network from '../network.js';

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
    this.finishingOrder = [];        // horses, in the order they finished
    this.resultsShown = false;       // true once the results are on screen

    // The grass. A "tileSprite" repeats a picture over and over,
    // so we can scroll it forever by moving the picture inside it.
    this.grass = this.add.tileSprite(0, 0, this.scale.width / track.pictureScale, track.pictureHeight, 'track')
      .setOrigin(0)                     // position it by its top-left corner
      .setScale(track.pictureScale)     // draw it bigger
      .setDepth(-1);                    // behind everything

    this.createRunners();
    this.listenToPhones();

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

  // Picks random horses, gives one to each player, and puts them on the track
  createRunners() {
    const { numberOfRunners, track, files } = config;
    const players = [...network.players.values()];

    // Every horse number whose picture loaded: [0, 1, 2 ... 19]
    const allHorseNumbers = [];
    for (let number = 0; number < files.numberOfHorseSheets; number++) {
      if (this.textures.exists('geegee' + number)) allHorseNumbers.push(number);
    }

    // How many run today: random, but at least one per player
    const howMany = Math.min(
      Math.max(Phaser.Math.Between(numberOfRunners.min, numberOfRunners.max), players.length),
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

    // The first horses go to the players; the rest are computer horses
    players.forEach((player, i) => {
      const horse = this.horses[i];
      if (!horse) return;   // more players than horse pictures!

      horse.giveToPlayer(player);
      network.sendToPlayer(player.id, 'you:horse', { number: horse.number, jumpMode: player.jumpMode });
    });

    // Keep a list of every runner for the results (this.horses shrinks as horses leave)
    this.allRunners = [...this.horses];

    network.sendToAll('race:state', { state: 'trot' });
    console.log(`${howMany} runners, ${players.length} players`);
  }

  // Finds the horse belonging to a player (or nothing)
  horseOfPlayer(playerId) {
    return this.allRunners.find(horse => horse.player?.id === playerId);
  }

  // Sends a message to a horse's player, if it has one
  tellPlayer(horse, event, data = {}) {
    if (horse.player) network.sendToPlayer(horse.player.id, event, data);
  }

  // What to do when a phone presses something, or leaves
  listenToPhones() {
    network.listenWhileSceneRuns(this, 'action', (playerId, type) => {
      const horse = this.horseOfPlayer(playerId);

      if (type === 'boost' && horse && horse.useBoost()) {
        this.tellPlayer(horse, 'you:boostUsed');
      }

      if (type === 'jump' && horse) {
        this.playerPressedJump(horse);
      }

      if (type === 'backToLobby' && this.resultsShown) {
        this.backToLobby();
      }
    });

    // A player left: the computer takes over their horse
    network.listenWhileSceneRuns(this, 'playerLeft', playerId => {
      this.horseOfPlayer(playerId)?.playerLeft();
    });

    // ENTER on the TV's keyboard goes back to the lobby after the results
    this.input.keyboard.on('keydown-ENTER', () => {
      if (this.resultsShown) this.backToLobby();
    });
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
    network.sendToAll('race:state', { state: 'racing' });   // phones can now BOOST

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

  // Checks every racing horse against every fence:
  //  - Auto jumpers jump by themselves when they get close.
  //  - Manual jumpers get a warning on their phone, and must press JUMP.
  //    If they don't press it before reaching the fence, they jump badly.
  checkForJumps() {
    this.fences.forEach(fence => {
      this.horsesStillRacing().forEach(horse => {
        if (horse.fencesJumped.has(fence)) return;   // already jumped this one

        const distanceToFence = fence.x - horse.x;    // positive = the fence is in front

        if (horse.jumpMode === 'manual') {
          this.checkManualJumper(horse, fence, distanceToFence);
        } else {
          const jumpDistance = config.fence.jumpDistance * horse.scaleX;
          const closeEnough = distanceToFence > 0 && distanceToFence < jumpDistance;
          if (closeEnough) this.jump(horse, fence, 'auto');
        }
      });
    });
  }

  // A manual jumper getting near a fence
  checkManualJumper(horse, fence, distanceToFence) {
    // Fence coming up: light up their JUMP button (once per fence)
    const inWarningZone = distanceToFence > 0 && distanceToFence < config.players.jumpWarningDistance;
    if (inWarningZone && horse.fenceToJump !== fence) {
      horse.fenceToJump = fence;
      this.tellPlayer(horse, 'you:fenceComing');
    }

    // Fence close enough for a perfect jump: tell them NOW (once per fence)
    const inPerfectZone = distanceToFence > 0 && distanceToFence <= config.players.perfectJumpDistance;
    if (inPerfectZone && horse.toldToJumpNow !== fence) {
      horse.toldToJumpNow = fence;
      this.tellPlayer(horse, 'you:jumpNow');
    }

    // Reached the fence without pressing JUMP: a clumsy jump
    if (distanceToFence <= 0) {
      this.jump(horse, fence, 'missed');
    }
  }

  // A manual jumper pressed JUMP on their phone.
  // Close to the fence = perfect jump. Further away = early jump.
  playerPressedJump(horse) {
    const fence = horse.fenceToJump;
    if (!fence || !fence.active || horse.fencesJumped.has(fence) || !horse.isStillRacing()) return;

    const distanceToFence = fence.x - horse.x;
    const timing = distanceToFence <= config.players.perfectJumpDistance ? 'perfect' : 'early';
    this.jump(horse, fence, timing);
  }

  // Makes a horse jump a fence and tells its player how it went
  //   timing - 'auto', 'perfect', 'early' or 'missed' (see Horse.jumpFence)
  jump(horse, fence, timing) {
    // Bad luck is switched off once only a few horses are left
    const allowBadLuck = this.horsesStillRacing().length > config.jumpChances.minHorsesLeft;

    const result = horse.jumpFence(fence, allowBadLuck, timing);
    this.tellPlayer(horse, 'you:jumped', { result, timing });
  }

  // Called by a horse when its status changes later on (pulled muscle, retired, second wind)
  horseStatusChanged(horse, message) {
    this.tellPlayer(horse, 'you:news', { text: `You ${message}!` });
  }

  // Any racing horse that the finish line has reached has finished
  checkForFinishers() {
    if (this.finishLine) {
      this.horsesStillRacing().forEach(horse => {
        if (horse.x < this.finishLine.x) return;   // not there yet

        horse.crossFinishLine();
        this.finishingOrder.push(horse);
        const place = placeName(this.finishingOrder.length);
        this.tellPlayer(horse, 'you:news', { text: `You finished ${place}!` });

        // The winner! Slow everything down
        if (this.finishingOrder.length === 1) {
          console.log(`Winner: horse ${horse.number}`);
          this.changeRaceSection('finished');
        }
      });
    }

    // Once nobody is still racing, show the results (just once)
    const raceHasStarted = this.raceSection !== 'trot';
    const nobodyLeft = this.horsesStillRacing().length === 0;
    if (raceHasStarted && nobodyLeft && !this.resultsShown) {
      this.resultsShown = true;
      this.time.delayedCall(2000, () => this.showResults());
    }
  }

  // Shows the finishing order on the TV and tells every phone their place
  showResults() {
    const lines = [];

    // Finishers, in order
    this.finishingOrder.forEach((horse, i) => {
      lines.push(`${placeName(i + 1)}   ${runnerName(horse)}`);
      this.tellPlayer(horse, 'you:result', { text: `You came ${placeName(i + 1)} of ${this.allRunners.length}` });
    });

    // Everyone who didn't finish
    const whyNot = { fallen: 'fell', pulledMuscle: 'pulled a muscle', retired: 'retired' };
    this.allRunners
      .filter(horse => !this.finishingOrder.includes(horse))
      .forEach(horse => {
        const reason = whyNot[horse.status] || 'did not finish';
        lines.push(`-   ${runnerName(horse)} (${reason})`);
        this.tellPlayer(horse, 'you:result', { text: `You didn't finish: you ${reason}` });
      });

    // A dark box with the results on it
    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, 1100, 1000, 0x000000, 0.8).setDepth(20000);
    this.add.text(width / 2, 70, 'RESULTS', {
      fontFamily: 'Arial Black, Arial, sans-serif', fontSize: '64px', color: '#ffe066'
    }).setOrigin(0.5, 0).setDepth(20001);
    this.add.text(width / 2 - 450, 170, lines.join('\n'), {
      fontFamily: 'Arial, sans-serif', fontSize: lines.length > 14 ? '30px' : '38px', color: '#ffffff', lineSpacing: 6
    }).setDepth(20001);

    network.sendToAll('race:state', { state: 'results' });
    console.log('Results:\n' + lines.join('\n'));
  }

  // Back to the waiting room for another race
  backToLobby() {
    this.scene.start('LobbyScene');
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

// Turns 1 into '1st', 2 into '2nd', 3 into '3rd', 4 into '4th' and so on
function placeName(place) {
  const lastDigit = place % 10;
  const lastTwo = place % 100;
  if (lastDigit === 1 && lastTwo !== 11) return place + 'st';
  if (lastDigit === 2 && lastTwo !== 12) return place + 'nd';
  if (lastDigit === 3 && lastTwo !== 13) return place + 'rd';
  return place + 'th';
}

// The name shown for a horse: the player's name, or "Horse 7" for computer horses
function runnerName(horse) {
  return horse.player ? `${horse.player.name} (horse ${horse.number})` : `Horse ${horse.number}`;
}
