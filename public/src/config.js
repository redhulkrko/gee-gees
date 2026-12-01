// ============================================================
// SETTINGS
// Every number the race uses lives here, so you can tweak the
// race without touching the game code.
// Times are in milliseconds (ms): 1000 ms = 1 second.
// Speeds are in pixels per second (px/s).
// ============================================================

export default {
  // The size the game is designed at. Phaser stretches it to fit
  // any screen, keeping the same shape (16:9, like a TV).
  width: 1920,
  height: 1080,

  // ----- Picture files -----
  files: {
    horse: 'assets/horse-{n}.png',     // {n} gets swapped for 0, 1, 2 ... 19
    horseFrameSize: { width: 245, height: 200 },  // size of ONE picture in a horse sheet
    numberOfHorseSheets: 20,                  // how many horse sheets there are (horse-0 to horse-19)
    fence: 'assets/hedge-jump.png',
    track: 'assets/grass-track.png',
    finishLine: 'assets/finish-line.png'
  },

  // ----- Animations -----
  // Each horse sheet is a grid of pictures, numbered from 0
  // (left to right, then down a row). "frames" lists which pictures
  // to play, in order. "frameRate" = pictures per second.
  // "repeat: -1" = loop forever, "repeat: 0" = play once.
  animations: {
    trot:   { frames: [26, 27, 28, 29, 30, 31, 32, 33], frameRate: 10, repeat: -1 },
    gallop: { frames: [2, 3, 4, 5, 6, 7, 8, 9, 10, 0, 1], frameRate: 18, repeat: -1 },
    jump:   { frames: [4, 11, 12, 13, 14, 15, 16, 17, 18, 1], frameRate: 14, repeat: 0 },
    fall:   { frames: [20, 21, 22, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 22, 22, 23, 23, 24, 24, 25, 25, 26], frameRate: 10, repeat: 0 }
  },

  // How many horses run. A random number between these two.
  numberOfRunners: { min: 8, max: 20 },

  // ----- The track -----
  // "top" and "bottom" are how far down the screen (in pixels) a horse's
  // feet can be. Near the top = far away, so drawn smaller.
  // Near the bottom = close up, so drawn bigger.
  track: {
    top: 560,
    bottom: 1020,
    smallestSize: 1.2,     // how big a horse is drawn at the top (1 = normal size)
    biggestSize: 2,        // how big a horse is drawn at the bottom
    pictureScale: 1,       // how much bigger to draw the grass picture (1 = its real size)
    pictureHeight: 1500    // height of the grass picture in pixels. The grass in it runs from
                           //   y 509 to 1196, so it fills the screen from 509 down past the bottom,
                           //   and top / bottom above (560-1020) sit inside it
  },

  // ----- How fast the ground scrolls past -----
  // The "camera" follows the horses, so the grass scrolls left.
  // Scroll speed = baseScrollSpeed x the current section's trackSpeed.
  baseScrollSpeed: 540,
  raceSections: {
    trot:         { trackSpeed: 0.3 },                   // walking up to the start
    firstFurlong: { trackSpeed: 1.2, legSpeed: 1 },      // first part of the race
    midRace:      { trackSpeed: 1.4, legSpeed: 1.17 },   // middle part
    lastFurlong:  { trackSpeed: 1.6, legSpeed: 1.44 },   // the home straight
    finished:     { trackSpeed: 0.2 }                    // after the winner crosses the line
  },
  // legSpeed = how much faster the gallop animation plays in that section
  startingTrackSpeed: 0.9,     // trackSpeed at the moment the race starts
  speedChangeSmoothness: 0.5,  // how quickly the scroll speed changes (bigger = quicker)

  // ----- Race timings -----
  race: {
    trotTime: 18000,                        // how long the horses trot before the race starts
    numberOfFences: 9,
    timeBetweenFences: { min: 15000, max: 17000 },
    timeBeforeSecondLastFence: 20000,       // a longer gap here
    timeBeforeLastFence: 8500,              // a shorter gap here
    midRaceStartsAfterFence: 3,             // the middle section starts after this fence...
    sectionChangeDelay: 7000,               // ...plus this long (same for the home straight)
    timeToFinishLine: 14000,                // from the last fence to the finish line appearing
    decisionInterval: 700                   // how often every horse decides what to do next
  },

  // ----- How horses behave -----
  // "Forward speed" here means speed ON SCREEN compared with the scrolling
  // grass: positive = pulling ahead, negative = dropping back.
  horse: {
    speedChange: 10,            // how much a horse speeds up or slows down at each decision
    slowestSpeed: -30,          // limits on forward speed
    fastestSpeed: 60,
    maxUpDownSpeed: 30,         // how fast a horse can wander up or down the track
    personalSpaceWidth: 210,    // how close another horse can get before this one moves away
    personalSpaceHeight: 20,    //   (both are multiplied by the horse's size)
    moveAwaySpeed: 40,          // how fast it moves out of the way
    keepLeaderOnScreenPull: 0.05,  // how hard the whole pack is pulled to keep the leader on screen
    catchUpPush: 5,             // push for a horse about to fall off the left edge
    secondWindBoost: 10,        // extra speed at each decision on the home straight
    pulledMuscleSlowdown: 5,    // speed lost at each decision with a pulled muscle
    retiringSlowdown: 20,       // speed lost at each decision when giving up
    legSpeedRange: [0.9, 1.1]   // every horse's legs move at a slightly different speed
  },

  // Where fences and the finish line appear, and how big they're drawn
  fence: {
    size: 0.74,           // 1 = the picture's real size. At 0.74 the hedge's back panel sits on the
                          //   far edge of the track (y 560) and its front panel just below the near edge
    heightOnScreen: 750,  // where the MIDDLE of the fence picture goes, down the screen
    jumpDistance: 60      // how close (x horse size) a horse gets before it jumps
  },
  finishLine: { size: 0.75, heightOnScreen: 890 },

  // ----- Players (people on phones) -----
  players: {
    boostAmount: 120,          // extra forward speed while boosting
    boostTime: 3000,           // how long a boost lasts (ms). Each player gets ONE boost per race
    jumpWarningDistance: 1000, // manual jumpers: the JUMP button lights up when the fence is this
                               //   many pixels ahead (about 1.3 seconds at full speed)
    perfectJumpDistance: 550,  // pressing JUMP when the fence is closer than this = a perfect jump.
                               //   The phone gets a long buzz + "JUMP NOW!" as it starts. 550 gives
                               //   about 0.6 seconds to react. Further away = an early jump (normal luck)
    missedJumpFallChance: 0.25, // manual jumpers who don't press JUMP in time: 1 in 4 fall
    perfectJumpSpeed: [20, 60]  // a perfectly timed jump lands with a speed between these
  },

  // ----- Luck at each fence -----
  // Chance of each thing happening to a horse at a fence.
  // 1 / 41 means "1 in 41". These come from the original dice rolls.
  jumpChances: {
    fall: 1 / 41,
    stumble: 3 / 41,             // slows down a lot, but keeps going
    pulledMuscle: 3 / 121,       // only if it's past the middle of the screen
    retire: 1 / 121,             // gives up
    secondWind: 3 / 121,         // only if it's near the back: a burst of speed later
    badLuckDelay: [500, 10000],  // pulled muscle / retire / second wind happen after this long
    minHorsesLeft: 4             // no more falls, pulls or retirements once this few are left
  }
};
