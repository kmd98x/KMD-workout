# Exercise animations

Generator for the looping exercise videos in `public/exercise-anim/`
(`<id>.mp4` + `<id>.jpg` poster). Everything is drawn here: a 3D figure made
of simple shapes, posed by inverse kinematics and rendered with three.js in
headless Chrome. No third-party artwork or motion data is used.

Light beige on the mauve figure = the muscles doing most of the work
(`muscles.p`), light brown = muscles that help (`muscles.s`), like the
muscle map in the app (palette `PAL=c`; `a` = porcelain figure with rose
muscles, rejected as too bright). Colours follow the app's
bordeaux design: the background `#301420` is a card in the app (page
`#260a17` + 5 % ivory), so the video runs seamlessly into it. Render at
`--size 800`: the app shows the video at most 264 px wide, so this is
sharp on 3x phone screens.
`PAL=b` renders an alternative palette (dusky figure, beige muscles).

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
python3 render.py stills squat-barbell hip-thrust-barbell --at 0,0.5
python3 render.py video squat-barbell --size 480
python3 catalog.py
```

Copy `out/mp4/*.mp4` and `out/poster/*.jpg` to `public/exercise-anim/` and
`out/animationData.ts` to `features/exercises/library/`.

## Adding an exercise

Add a `def({...})` in the right file under `exercises/`, render stills to
check the pose from a few moments in the loop, then render the video. Add
the names people use for it to `aliases` so the app finds it.
