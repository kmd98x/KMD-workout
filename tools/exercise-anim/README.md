# Exercise animations

Generator for the looping exercise videos in `public/exercise-anim/`
(`<id>.mp4` + `<id>.jpg` poster). Everything is drawn here: a figure made
of simple shapes, posed by inverse kinematics and rendered with three.js in
headless Chrome. No third-party artwork or motion data is used.

**Style in the app: flat line drawing** (`STYLE=line INK=fill`), chosen by
Martina in December 2026 after the shaded 3D look: a slim female figure
with a high bun, filled mauve `#82606a`, with a thin ivory outline
`#e6dad0`; light beige `#ead5bf` = the muscles doing most of the work
(`muscles.p`), light brown `#b8978a` = muscles that help (`muscles.s`), on
the app's card colour `#301420` so the video runs seamlessly into the tile.
Render at `--size 800`: the app shows the video at most 264 px wide, so
this is sharp on 3x phone screens.

How the line style works (`render/render.js`, `style=line`):
- every body part and piece of equipment is drawn flat with its own id; a
  line goes where the id changes and the depth jumps (one thing in front of
  another), so parts that grow into each other (thigh into hip) get no line;
- the outer contour of the figure comes from a softened body mask (per body
  cluster, so gaps between legs stay open), which melts the places where the
  body shapes meet into one smooth line;
- muscle zones come from a second pass with the muscle shapes drawn a bit
  larger;
- the figure itself is slimmer in this style (`setShape("line")`,
  `Body.primsLine`).

Other inks: `paper` (dark line on white, like Martina's reference), `ivory`
/ `ivorym` (bordeaux line on ivory, without/with muscles), `app` / `appm`
(ivory outline on bordeaux, without/with muscles), `fill2` (ivory figure).
Settings: `LW` line width (1.4 in the app), `SM` contour softening in pixels
at 800 (6 in the app). The old shaded look is still `STYLE=3d` with `PAL=c`.

## Layout

- `engine/core.js` – vector math, timing curves (`repUp`, `repDown`, `keys`),
  the `Body` model (trunk frames, two-bone IK for arms/legs, feet, muscle shapes).
- `engine/equip.js` – barbell, dumbbell, kettlebell, benches, cable towers, …
- `engine/frame.js` – turns one exercise + time into primitives.
- `exercises/*.js` – one `def({...})` per exercise: id, English title (Hevy
  naming), Dutch name `nl`, group, muscles, camera, and `pose(t, B)` which
  poses the body for time `t` (0..1, one loop) and returns the equipment.
  `exercises/hold.js` holds what the hands carry (bar on the back, dumbbells…).
- `render/` – the three.js page (lights, materials, camera fit).
- `render.py` – drives Chrome: `stills` (contact sheets to check poses) and
  `video` (mp4 + poster; skips files that exist, `FORCE=1` to redo).
- `sheet.py` – tiles stills into review sheets.
- `catalog.py` – writes `out/catalog.json` and `out/animationData.ts`
  (the app's name → id map, copied to `features/exercises/library/`).

## Use

```sh
cd tools/exercise-anim
npm install                 # three.js
pip install playwright pillow
python3 render.py list      # out/list.json
export STYLE=line INK=fill LW=1.4 SM=6
python3 render.py stills squat-barbell hip-thrust-barbell --at 0,0.5
python3 render.py video squat-barbell --size 800
OUTDIR=out-x python3 render.py video all --size 800   # all, ~2 h (2 processes)
python3 catalog.py
```

`OUTDIR` picks the output folder (default `out/`). Copy `<outdir>/mp4/*.mp4`
and `<outdir>/poster/*.jpg` to `public/exercise-anim/` and
`out/animationData.ts` to `features/exercises/library/`.

## Adding an exercise

Add a `def({...})` in the right file under `exercises/`, render stills to
check the pose from a few moments in the loop, then render the video. Add
the names people use for it to `aliases` so the app finds it.
