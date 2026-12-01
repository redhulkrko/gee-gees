# Gee-Gees

A Jackbox-style horse race. The race shows on a TV (or any big screen); players join and control their horse from their phones.

## How a game works

1. Open the game on the TV. It shows a **room code** and a QR code.
2. Players go to the address shown (ending in `/play`) on their phones, or scan the QR code, then enter the code and their name.
3. Each player picks **Auto** jumping (the horse jumps by itself) or **Manual** jumping (press JUMP when a fence comes; good timing gives a perfect jump, missing it risks a fall).
4. The first player to join is the **VIP**. They press **Everybody's in!** to start. (ENTER on the TV's keyboard also works.)
5. During the race every player gets **one BOOST**.
6. After the results, the VIP sends everyone back to the lobby for another race. New players can join then.

## Running it

This needs Node.js (Codespaces already has it).

```
npm install     (first time only)
npm start
```

Then open the address it prints (port 3000) on the TV.

**In a Codespace:** open the **Ports** tab, right-click port **3000** and set **Port Visibility** to **Public**. Otherwise phones get asked to sign in to GitHub and can't join. Open the forwarded address on the TV; phones use the same address with `/play`.

Live Server won't work any more: phones need the server to talk to the TV.

## Animation test scene

Add `?test` to the end of the TV address (for example `http://localhost:3000/?test`) to check animation frame numbers. It shows the whole horse sheet with numbered frames: blue boxes are the frames in the current animation, and a yellow box marks the frame showing right now. The keys are listed on screen.

## Layout editor

Add `?layout` to the end of the TV address (for example `http://localhost:3000/?layout`) to line things up without running a race. It shows the grass, a fence, the finish line and three horses (back, middle and front of the track), standing still, with guide lines for the far and near edges of the track.

- **1–9, 0 or TAB**: pick a setting (track edges, horse sizes, grass size, fence size, height and jump distance, finish line size and height)
- **UP / DOWN**: change it (hold **SHIFT** for 10× steps). You see the change straight away
- **Drag a horse** with the mouse to see its size anywhere on the track
- **C**: copy the numbers, ready to paste into `public/src/config.js`

Changes in the editor aren't saved by themselves: refreshing goes back to what's in `config.js`.

## Files

| File | What it does |
|---|---|
| `server.js` | Serves the pages, makes rooms and passes messages between the TV and the phones |
| `public/index.html` | The TV page |
| `public/src/main.js` | Starts the game |
| `public/src/config.js` | Every setting: timings, speeds, chances, boost, jumping, picture paths, animation frames |
| `public/src/network.js` | The TV's connection to the server |
| `public/src/scenes/LoadingScene.js` | Loads the pictures and makes the animations |
| `public/src/scenes/LobbyScene.js` | The waiting room: room code, QR code, list of players |
| `public/src/scenes/RaceScene.js` | Runs the race |
| `public/src/scenes/AnimationTestScene.js` | The `?test` frame checker |
| `public/src/scenes/LayoutScene.js` | The `?layout` editor |
| `public/src/objects/Horse.js` | One horse |
| `public/phone/` | The phone controller page |

## Sprite files

Put the pictures here (or change the paths in `files` in `public/src/config.js`):

| File | What |
|---|---|
| `public/assets/medres/horse-0.png` … `horse-19.png` | horse spritesheets, 245 × 200 frames |
| `public/assets/lowres/jumpfence1.png` | fence |
| `public/assets/lowres/grasstrack1.png` | grass track (tiles left to right) |
| `public/assets/compressed/finishline.png` | finish line |

Any missing picture shows as a green box instead of crashing; missing horses are left out of the race.

## Branches

- `main`: stable
- `dev`: integration branch; feature branches are merged into `dev`, then deleted
