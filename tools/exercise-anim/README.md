# Exercise animations

Generator for the looping exercise videos in `public/exercise-anim/`
(`<id>.mp4` + `<id>.jpg` poster). Everything is made here: the motion is
posed by inverse kinematics and rendered with three.js in headless Chrome.
No third-party motion data or artwork is used; the realistic body is the
MakeHuman base mesh (see below, CC0).

**Style in the app: realistic** (`STYLE=real BG=dark RPAL=app`), chosen by
Martina on 14 December 2026 after the line drawing: a realistic 3D woman in
the app's own colours (no black: mauve long-sleeve crop top and leggings like
the line-drawing figure, ivory trainers, dark hair in a bun; equipment in
plum) on the app's bordeaux `#301420`. The muscles doing most of the work
glow orange (`#ff5b24`, `muscles.p`), the muscles that help glow softer
(`muscles.s`). Without `RPAL=app` the clothes and equipment are black; with
`MUSCLES=paint` the muscles are coloured in light beige / light brown like
the line drawings instead of glowing.
Render at `--size 800`. One video takes about 10 s; all ~700 take about
70 min in 2 processes.

How the realistic style works (`render/render.js`, `style=real`,
`engine/real.js`):
- `real/body.json` is built once by `real/build_body.py` from the MakeHuman
  data (female base mesh with its default skeleton and skin weights; the
  macro targets for a fit woman). MakeHuman's base mesh and assets are CC0
  (public domain): https://github.com/makehumancommunity/makehuman
- every frame the engine's pose (trunk frames, arm and leg IK, `B.fingers`,
  `B.toes`) is turned into bone rotations (`Rig.pose`) and the mesh is
  skinned on the CPU;
- clothes, hair, brows and lips are painted in the shader from the rest
  pose; trainers are a smooth shape around the foot (`barefoot: true` on an
  exercise shows bare feet, for toe and foot drills);
- the muscle glow per vertex comes from the engine's muscle shapes in a
  reference pose;
- `focus: "fingers" | "hands" | "toes" | "feet" | "head" | "upper"` (with
  `:L` / `:R`) frames the camera on that part, for small movements.

**Earlier style: flat line drawing** (`STYLE=line INK=fill`), chosen by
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
  `exercises/extra.js` has the exercises of the big library (rotator cuff,
  hand, neck, breathing, hip, knee, ankle and foot work, carries,
  stretches); their titles are the library's names.
- `engine/real.js` + `real/` – the realistic body (see above).
- `catalog_map.json` – every exercise of the app's library
  (`features/exercises/library/catalog.json`) → its animation: its own one,
  or the closest movement. `catalog.py` writes these into the name map, so
  the app never has to guess.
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
export STYLE=real BG=dark RPAL=app   # the app's style (line style: STYLE=line INK=fill LW=1.4 SM=6)
python3 render.py stills squat-barbell hip-thrust-barbell --at 0,0.5
python3 render.py video squat-barbell --size 800
OUTDIR=out-x python3 render.py video all --size 800   # all, ~70 min in 2 processes
python3 catalog.py
```

`OUTDIR` picks the output folder (default `out/`). Copy `<outdir>/mp4/*.mp4`
and `<outdir>/poster/*.jpg` to `public/exercise-anim/` and
`out/animationData.ts` to `features/exercises/library/`.

## Adding an exercise

Add a `def({...})` in the right file under `exercises/`, render stills to
check the pose from a few moments in the loop, then render the video. Add
the names people use for it to `aliases` so the app finds it. For a new
exercise in the app's library, add its name to `catalog_map.json`.
