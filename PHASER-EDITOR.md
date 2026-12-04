# Using Phaser Editor with Gee-Gees

This branch (`phaser-editor-experiment`) is set up so Phaser Editor understands the project. Experiment freely: nothing here affects `dev`.

## Opening the project

1. Get the branch onto your computer, for example:
   ```
   git clone -b phaser-editor-experiment https://github.com/redhulkrko/gee-gees gee-gees-experiment
   cd gee-gees-experiment
   npm install
   ```
2. In Phaser Editor, open the **`gee-gees-experiment` folder** (the one with `package.json` in it) as the project.
3. To run the game, start the server in a terminal with `npm start`, then open `http://localhost:3000`. Phaser Editor's **Play** button opens this address too (it's set in `phasereditor2d.config.json`).

## What's been set up

| File | What it's for |
|---|---|
| `public/assets/asset-pack.json` | The list of every picture. Phaser Editor reads it to show your pictures, and **the game loads its pictures from it too**. Add, swap or rename pictures here with the **Asset Pack Editor**. |
| `public/publicroot` | An empty marker file. It tells Phaser Editor that `public` is the website's root, so picture addresses come out right (`assets/...`, not `public/assets/...`). |
| `phasereditor2d.config.json` | Phaser Editor settings: which folders to ignore (`node_modules`) and the address for the Play button. |
| `public/src/phaser-module.js` | A small bridge. Scenes made in Phaser Editor start with `import Phaser from "phaser"`, and this makes that line work in our game. |
| `public/src/editor/Playground.scene` | **An example scene made the Phaser Editor way**, with the grass, the hedge, the finish line and two horses. Open it to try the editor. |

## Try it: the Playground scene

1. In Phaser Editor, open `public/src/editor/Playground.scene`.
2. Drag the hedge or a horse somewhere else, or change a size in the Inspector.
3. **Save.** Phaser Editor rewrites `Playground.js` to match.
4. Open `http://localhost:3000/?playground` (or refresh it) to see your change in the game.

## Important: where to write code in editor-made scenes

Phaser Editor rewrites a scene's `.js` file every time you save its `.scene` file. Only code **between these two lines** is kept:

```js
/* START-USER-CODE */
   ...your code here...
/* END-USER-CODE */
```

(There are also small `START-USER-IMPORTS` and `START-USER-CTR-CODE` sections for imports and constructor code.) Anything written anywhere else gets wiped on the next save.

## Making your own scene

1. In Phaser Editor, create a new **Scene** file inside `public/src/editor/`.
2. Set its size to **1920 × 1080** in the scene settings (the game is designed at that size).
3. Add pictures from the Assets panel and arrange them.
4. In the user-code section, write a `create()` that calls `this.editorCreate()` (see `Playground.js` for an example).
5. Add your scene to the list in `public/src/main.js`:
   ```js
   import MyScene from './editor/MyScene.js';
   ...
   scene: [LoadingScene, LobbyScene, RaceScene, AnimationTestScene, LayoutScene, Playground, MyScene]
   ```
6. To open it, add a line in `LoadingScene.js` like the `?playground` one, or start it from another scene with `this.scene.start('MyScene')`.

## What stays as code

The lobby, the race and the phone controls are written by hand, not in Phaser Editor, so they open as ordinary code files rather than in the visual Scene Editor. Their numbers (speeds, sizes, positions, chances) are all in `public/src/config.js`. Visual layout ideas (where the grass, fences and finish line sit) are easiest to try in a Phaser Editor scene first, then copy the numbers into `config.js`.

## Getting the latest from dev

To bring later changes from `dev` into this branch:

```
git checkout phaser-editor-experiment
git pull origin dev
```
