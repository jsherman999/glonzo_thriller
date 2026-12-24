# Glonzo Thriller

![Three heroes and a crowd of skeletons dancing in front of a giant robot made of data center parts](docs/cover.jpg)

**Play it: https://jsherman999.github.io/glonzo_thriller/**

Glonzo is a data center that wakes up, takes itself apart and stands up as a giant robot. You fight it with a laser sword and your fists. Call in Bender and Timnet, and once all three of you are together you can start the Thriller Attack: a synchronized dance where every hit you land, all three of you land at the same moment.

## How to play

| Key | What it does |
| --- | --- |
| W A S D or arrows | Move |
| J or left click | Laser sword |
| K or right click | Punch |
| Space | Jump, press twice to leap |
| L or Shift | Dodge |
| E | Lift a car or other wreckage, then throw it |
| 1, 2 | Call Bender, call Timnet |
| T | Thriller Attack, when all three of you are there |
| M | Sound on or off |
| Esc or P | Pause |

On a phone or tablet you get a joystick and buttons.

- Bender and Timnet can be called when their buttons fill up. Hitting Glonzo fills them faster.
- Fill the thin bar under Glonzo's health to knock it down. It takes extra damage while it is down.
- During the dance, use sword and punch on the beat. Hits on the beat do much more damage, and a run of them does more still.

## Music

The music is original. "Thriller" is under copyright, so this game uses none of its melody, lyrics or recording. The dance track is a new spooky funk tune at 118 beats per minute, played live by a small synthesizer in `js/audio.js`. The choreography is also new, with zombie-style moves.

## Run it on your computer

There is nothing to install or build. Serve the folder and open it:

```bash
python3 -m http.server 8444
```

Then go to http://localhost:8444. Opening `index.html` directly from disk will not work, because browsers block JavaScript modules there.

GitHub Pages serves the `main` branch as it is, so pushing to `main` updates the live game.

## What is in here

| File | What it holds |
| --- | --- |
| `js/main.js` | Game flow, camera, input and on-screen display |
| `js/glonzo.js` | The data center, its transformation and its attacks |
| `js/fighters.js` | You, Bender and Timnet in a fight |
| `js/dance.js` | The dance moves and routines |
| `js/audio.js` | Synthesizer, songs and sound effects |
| `js/characters.js`, `js/pose.js` | Character models and how they move |
| `js/world.js`, `js/fx.js` | The place, the lighting and the effects |

Uses [three.js](https://threejs.org) (MIT) and the fonts Shrikhand and Barlow Semi Condensed (SIL Open Font License). Copies and licenses are in `vendor/` and `fonts/`.
