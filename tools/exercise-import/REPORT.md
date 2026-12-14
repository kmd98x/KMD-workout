# Import van de oefeningendataset: rapport

Gegenereerd door `tools/exercise-import/build.py`. Niets in de bestaande bibliotheek of in gebruikersgegevens is gewijzigd: de nieuwe oefeningen staan in een apart bestand (`features/exercises/library/catalog.json`).

| | Aantal |
|---|---|
| Oefeningen in de app vóór de import (ingebouwd, incl. 7 cardio) | 111 |
| Kandidaten in de dataset | 701 |
| Exacte dubbelen (zelfde naam of alias) | 40 |
| Inhoudelijke dubbelen (zelfde oefening, andere naam) | 40 |
| Twijfelgevallen (apart gehouden, te controleren) | 19 ingebouwde oefeningen, 34 kandidaten |
| Nieuw toegevoegd | 621 |
| Bestaande oefeningen behouden | 111 (alle) |
| Uitgesloten (geen algemene fitness) | 0 oefeningen; groepen: Jaw muscles, Facial muscles, Other head and throat muscles |
| Specialist aanbevolen (aparte categorie) | 64 |
| Afwijkende gegevens bij bestaande oefeningen | 5 |
| Totaal na de import | 732 |

## Exacte dubbelen

- Arnold Press ← `arnold_press`
- Dumbbell Bench Press ← `dumbbell_bench_press`
- Push-up ← `push_up`
- Chest Dip ← `chest_dip`
- Pull-up ← `pull_up`
- Chin-up ← `chin_up`
- Lat Pulldown ← `lat_pulldown`
- Pendlay Row ← `pendlay_row`
- T-Bar Row ← `t_bar_row`
- Seated Cable Row ← `seated_cable_row`
- Inverted Row ← `inverted_row`
- Superman ← `superman`
- Dumbbell Shrug ← `dumbbell_shrug`
- Barbell Shrug ← `barbell_shrug`
- Barbell Curl ← `barbell_curl`
- Concentration Curl ← `concentration_curl`
- Hammer Curl ← `hammer_curl`
- Crunch ← `crunch`
- Reverse Crunch ← `reverse_crunch`
- Hanging Leg Raise ← `hanging_leg_raise`
- Ab Wheel Rollout ← `ab_wheel_rollout`
- Bicycle Crunch ← `bicycle_crunch`
- Russian Twist ← `russian_twist`
- Hip Thrust ← `barbell_hip_thrust`
- Glute Bridge ← `glute_bridge`
- Donkey Kick ← `donkey_kick`
- Bulgarian Split Squat ← `bulgarian_split_squat`
- Reverse Lunge ← `reverse_lunge`
- Walking Lunge ← `walking_lunge`
- Step-up ← `step_up`
- Front Squat ← `front_squat`
- Hack Squat ← `hack_squat`
- Leg Extension ← `seated_leg_extension`
- Romanian Deadlift ← `romanian_deadlift`
- Stiff Leg Deadlift ← `stiff_leg_deadlift`
- Seated Leg Curl ← `seated_leg_curl`
- Lying Leg Curl ← `lying_leg_curl`
- Standing Calf Raise ← `standing_calf_raise`
- Single-leg Calf Raise ← `single_leg_calf_raise`
- Donkey Calf Raise ← `donkey_calf_raise`

## Inhoudelijke dubbelen

Bestaande naam blijft; de naam uit de dataset wordt een zoekalias.

- Push Press ← `barbell_push_press`
- Front Raise ← `dumbbell_front_raise`
- Lateral Raise ← `dumbbell_lateral_raise`
- Rear Delt Fly ← `bent_over_dumbbell_reverse_fly`
- Upright Row ← `barbell_upright_row`
- Bench Press ← `barbell_bench_press`
- Floor Press ← `barbell_floor_press`
- Incline Bench Press ← `incline_barbell_bench_press`
- Decline Bench Press ← `decline_barbell_bench_press`
- Chest Fly ← `dumbbell_fly`
- Cable Fly ← `cable_crossover`
- Pec Deck ← `pec_deck_fly`
- Barbell Row ← `bent_over_barbell_row`
- Straight-arm Pulldown ← `straight_arm_cable_pulldown`
- Farmer's Walk ← `farmer_s_carry`
- Face Pull ← `rope_face_pull`
- Dumbbell Curl ← `standing_dumbbell_curl`
- Cable Curl ← `standing_cable_curl`
- Incline Curl ← `incline_dumbbell_curl`
- Spider Curl ← `dumbbell_spider_curl`
- Close Grip Bench Press ← `close_grip_barbell_bench_press`
- Overhead Extension ← `overhead_dumbbell_triceps_extension`
- One-arm Extension ← `single_arm_overhead_dumbbell_triceps_extension`
- Rope Pushdown ← `rope_triceps_pushdown`
- Tricep Kickback ← `dumbbell_triceps_kickback`
- Skullcrusher ← `barbell_lying_triceps_extension`
- Behind-the-back Wrist Curl ← `behind_the_back_barbell_wrist_curl`
- Reverse Wrist Curl ← `barbell_reverse_wrist_curl`
- Plate Pinch ← `plate_pinch_hold`
- Cable Crunch ← `kneeling_cable_crunch`
- Plank ← `forearm_plank`
- Cable Kickback ← `cable_glute_kickback`
- Glute Machine ← `glute_kickback_machine`
- Lateral Leg Raise ← `side_lying_hip_abduction`
- Good Morning ← `barbell_good_morning`
- Single-leg RDL ← `single_leg_dumbbell_romanian_deadlift`
- Nordic Curl ← `nordic_hamstring_curl`
- Seated Calf Raise ← `seated_calf_raise_machine`
- Deadlift ← `conventional_deadlift`
- Thruster ← `barbell_thruster`

## Twijfelgevallen

Niet samengevoegd. De varianten uit de dataset staan als eigen oefening in de bibliotheek.

- **Shoulder Press**: `standing_barbell_overhead_press`, `seated_barbell_shoulder_press`, `seated_dumbbell_shoulder_press`, `machine_shoulder_press`. Naam zegt niet of het staand/zittend en met stang, dumbbells of machine is.
- **Handstand Push-up**: `wall_assisted_handstand_push_up`. Import is de variant met steun tegen de muur.
- **Preacher Curl**: `ez_bar_preacher_curl`, `dumbbell_preacher_curl`, `machine_preacher_curl`, `cable_preacher_curl`. Animatie toont een rechte stang; import heeft alleen EZ-bar, dumbbell, machine en kabel.
- **Tricep Pushdown**: `straight_bar_triceps_pushdown`, `v_bar_triceps_pushdown`. Welke stang (recht of V) staat niet in de naam.
- **Machine Pulldown**: `plate_loaded_lat_pulldown`. Machine met gewichtsschijven of met een gewichtenblok is niet bekend.
- **Dumbbell Row**: `one_arm_dumbbell_row`, `bent_over_dumbbell_row`. Eén arm op een bank of voorovergebogen met twee dumbbells?
- **Chest Supported Row**: `chest_supported_dumbbell_row`, `chest_supported_t_bar_row`, `seated_row_machine`. Animatie toont een machine; import heeft dumbbell, T-bar en machine.
- **Back Extension**: `45_degree_back_extension`, `horizontal_back_extension`. Hoek van de bank (45 graden of horizontaal) is niet bekend.
- **Squat**: `high_bar_back_squat`, `low_bar_back_squat`. Import maakt onderscheid tussen hoge en lage stangpositie.
- **Leg Press**: `45_degree_leg_press`, `horizontal_leg_press`. Type leg press is niet bekend.
- **Goblet Squat**: `dumbbell_goblet_squat`, `kettlebell_goblet_squat`. Dumbbell of kettlebell staat niet in de naam.
- **Wrist Curl**: `barbell_wrist_curl`, `dumbbell_wrist_curl`. Stang of dumbbell staat niet in de naam.
- **Clean**: `power_clean`. Een clean (diep zitten) is niet hetzelfde als een power clean.
- **Snatch**: `power_snatch`. Een snatch is niet hetzelfde als een power snatch.
- **Hang Clean**: `hang_power_clean`. Hang clean versus hang power clean.
- **Hang Snatch**: `hang_power_snatch`. Hang snatch versus hang power snatch.
- **Neck Flexion**: `gentle_isometric_neck_flexion`. Import is een rustige isometrische variant, geen dynamische nekbuiging.
- **Neck Extension**: `gentle_isometric_neck_extension`. Import is een rustige isometrische variant.
- **Neck Lateral Flexion**: `gentle_isometric_neck_side_bend`. Import is een rustige isometrische variant.

## Ingebouwd zonder tegenhanger in de dataset

Bench Dips, Heel Taps, Mountain Climbers, Clean & Jerk, Overhead Squat, StairMaster, Walking, Running, Cycling, Rowing, Elliptical, Swimming

## Afwijkende gegevens (bestaande waarde behouden)

- Superman: type: app `isolation`, dataset `compound`
- Hanging Leg Raise: type: app `isolation`, dataset `compound`
- Bicycle Crunch: type: app `isolation`, dataset `compound`
- Russian Twist: type: app `isolation`, dataset `compound`
- Glute Bridge: type: app `isolation`, dataset `compound`

## Specialist aanbevolen

Staan in een eigen categorie en zijn standaard verborgen in de bibliotheek.

Side-Lying Dumbbell External Rotation, Standing Cable External Rotation, Cable External Rotation at 90 Degrees, Band External Rotation, Band External Rotation at 90 Degrees, Bilateral Band External Rotation, Isometric Shoulder External Rotation Against Wall, Cable Internal Rotation, Band Internal Rotation, Isometric Shoulder Internal Rotation Against Wall, Dumbbell Full Can Raise, Dumbbell Scaption, Band Scaption, Quadruped Shoulder Weight Shift, Wall Ball Circles, Kettlebell Bottoms-Up Hold, Therapy Putty Finger Squeeze, Finger Curl with Gripper, Dumbbell Finger Curl, Tendon Gliding, Rubber Band Finger Extension, Rubber Band Finger Spread, Therapy Putty Finger Extension, Therapy Putty Tip Pinch, Therapy Putty Key Pinch, Resisted Thumb Opposition, Thumb-to-Finger Opposition, Finger Adduction Drill, Finger Abduction Drill, Intrinsic Plus Hand Exercise, Supine Chin Tuck, Seated Chin Tuck, Gentle Isometric Neck Flexion, Gentle Isometric Neck Extension, Gentle Isometric Neck Side Bend, Controlled Neck Rotation, Gentle Isometric Neck Rotation, Upper Cervical Nod, Diaphragmatic Breathing, 90-90 Breathing, Crocodile Breathing, Lateral Rib Expansion Breathing, Pursed-Lip Breathing, Inspiratory Muscle Training, Pelvic Floor Slow Contraction, Pelvic Floor Quick Contraction, Pelvic Floor Contract-Relax Drill, Pelvic Floor Relaxation Breathing, Supported Pelvic Floor Relaxation, Band Ankle Inversion, Band Plantarflexion-Inversion, Cable Ankle Inversion, Resisted Great Toe Flexion, Resisted Lesser Toe Flexion, Toe Flexion Isometric, Seated Tibial Internal Rotation, Active Thumb Flexion, Active Thumb Extension, Resisted Thumb Extension, Little Finger Abduction, Little Finger Opposition, Upper Trapezius Stretch, Levator Scapulae Stretch, Gentle Neck Side Tilt
