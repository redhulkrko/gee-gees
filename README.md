# Gee-Gees

A Phaser 3 horse race, designed to run full screen on a TV.

## Running locally

Browsers block loading modules and images straight from a file, so serve the folder:

```
npx serve
```

or use the VS Code **Live Server** extension, then open the address it shows.

## Files

- `src/main.js`: starts the game
- `src/config.js`: every setting (timings, speeds, chances, picture paths, animation frames)
- `src/scenes/LoadingScene.js`: loads the pictures and makes the animations
- `src/scenes/RaceScene.js`: runs the race
- `src/objects/Horse.js`: one horse

## Sprite files

Put the pictures here (or change the paths in `files` in `src/config.js`):

| File | What |
|---|---|
| `assets/medres/horse-0.png` … `horse-19.png` | horse spritesheets, 245 × 200 frames |
| `assets/lowres/jumpfence1.png` | fence |
| `assets/lowres/grasstrack1.png` | grass track (tiles left to right) |
| `assets/compressed/finishline.png` | finish line |

Any missing picture shows up as a green box instead of crashing; missing horses are left out of the race.

## Branches

- `main`: stable
- `dev`: integration branch; feature branches are merged into `dev`, then deleted
