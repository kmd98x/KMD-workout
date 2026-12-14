#!/usr/bin/env python3
"""
Builds the extended exercise catalog from the curated dataset, without
touching the built-in library.

    python3 tools/exercise-import/build.py            # write catalog + report
    python3 tools/exercise-import/build.py --dry-run  # only print the report

Inputs (all in this folder): data/fitness_exercise_database.json,
data/fitness_muscle_groups.csv and decisions.json (hand-checked dedupe
decisions for the built-in exercises). Reads the built-in library from
features/exercises/library/library.ts + exData.ts.

Output: features/exercises/library/catalog.json (a static module, like the
built-in library; no database change) and REPORT.md. The output only
depends on the inputs, so running it again gives the same file and never
duplicates anything. Optional: --custom names.json (a list of a user's own
exercise names, kept out of the repository) adds a local overlap report.
"""
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
LIB = ROOT / "features/exercises/library"

# ------------------------------------------------------------------ inputs

def load_builtins():
    src = (LIB / "library.ts").read_text()
    lib = src[src.index("export const LIBRARY"):src.index("export const CARDIO")]
    cardio = src[src.index("export const CARDIO"):src.index("export type MuscleGroup")]
    sections, cur = {}, None
    for line in lib.splitlines():
        m = re.match(r'\s+"?([A-Za-z ]+?)"?: \[(.*)$', line)
        if m:
            cur = m.group(1)
            sections[cur] = re.findall(r'"([^"]+)"', m.group(2))
            continue
        if cur:
            sections[cur] += re.findall(r'"([^"]+)"', line)
    exdata = {}
    for name, p, s, region, mv, t in re.findall(
        r'^\s+"?([^":]+?)"?: \["([^"]*)", "([^"]*)", "([^"]*)", "([^"]*)", "([^"]*)"\]', (LIB / "exData.ts").read_text(), re.M
    ):
        exdata[name] = {"p": [x for x in p.split(",") if x], "s": [x for x in s.split(",") if x], "region": region, "mv": mv, "t": t}
    return sections, re.findall(r'"([^"]+)"', cardio), exdata


SYN = [
    (r"\brdl\b", "romanian deadlift"), (r"\bpull[ -]?downs?\b", "pulldown"), (r"\bpush[ -]?downs?\b", "pushdown"),
    (r"\bpress[ -]?downs?\b", "pushdown"), (r"\bpull[ -]?ups?\b", "pullup"), (r"\bchin[ -]?ups?\b", "chinup"),
    (r"\bpush[ -]?ups?\b", "pushup"), (r"\bstep[ -]?ups?\b", "stepup"), (r"\bbiceps\b", "bicep"), (r"\btriceps\b", "tricep"),
    (r"\bskull ?crushers?\b", "skullcrusher"), (r"\bt[ -]bar\b", "tbar"), (r"\bflyes\b|\bflies\b", "fly"),
    (r"\b(curl|raise|row|squat|lunge|shrug|dip|extension)s\b", r"\1"),
]

def norm(s: str) -> str:
    s = s.lower().replace("’", "'")
    s = re.sub(r"[()\[\],/]", " ", s)
    for a, b in SYN:
        s = re.sub(a, b, s)
    s = re.sub(r"[^a-z0-9 ]", " ", s)
    return " ".join(s.split())

# ------------------------------------------------- anatomy → app muscle ids
# The app's statistics and body figure know 19 muscle areas. Imported
# anatomical names are mapped onto them; small muscles without an area on
# the figure (hand, foot, neck, breathing, rotator cuff, ...) map to none.
APP_MUSCLE = {
    "chest": ["Pectoralis major", "Clavicular pectoralis major", "Pectoralis minor"],
    "shoulders_front": ["Anterior deltoid"],
    "shoulders_side": ["Lateral deltoid", "Deltoids"],
    "shoulders_rear": ["Posterior deltoid"],
    "biceps": ["Biceps brachii", "Brachialis"],
    "triceps": ["Triceps brachii", "Triceps brachii long head", "Anconeus"],
    "forearms": ["Brachioradialis", "Forearm flexors", "Wrist flexors", "Wrist extensors", "Finger flexors", "Finger extensors",
                 "Flexor carpi radialis", "Flexor carpi ulnaris", "Extensor carpi radialis longus", "Extensor carpi radialis brevis",
                 "Extensor carpi ulnaris", "Pronator teres", "Pronator quadratus", "Supinator", "Palmaris longus",
                 "Flexor digitorum superficialis", "Flexor digitorum profundus", "Extensor digitorum", "Flexor pollicis longus",
                 "Extensor indicis", "Extensor digiti minimi", "Abductor pollicis longus", "Extensor pollicis longus", "Extensor pollicis brevis"],
    "traps": ["Upper trapezius", "Trapezius"],
    "upper_back": ["Middle trapezius", "Lower trapezius", "Rhomboids"],
    "lats": ["Latissimus dorsi", "Teres major"],
    "lower_back": ["Erector spinae", "Multifidus", "Quadratus lumborum"],
    "abs": ["Rectus abdominis", "Transversus abdominis", "Abdominal muscles", "Deep abdominal muscles"],
    "obliques": ["Obliques", "External oblique", "Internal oblique"],
    "hip_flexors": ["Hip flexors", "Iliopsoas", "Psoas major", "Iliacus", "Sartorius"],
    "glutes": ["Gluteus maximus", "Upper gluteus maximus", "Gluteus medius", "Gluteus minimus", "Anterior gluteus medius", "Posterior gluteus medius"],
    "abductors": ["Tensor fasciae latae"],
    "adductors": ["Adductors", "Hip adductors", "Adductor magnus", "Adductor longus", "Adductor brevis", "Gracilis", "Pectineus"],
    "quadriceps": ["Quadriceps femoris", "Rectus femoris", "Articularis genus"],
    "hamstrings": ["Hamstrings"],
    "calves": ["Gastrocnemius", "Soleus", "Calves", "Plantaris"],
}
TO_APP = {m: k for k, ms in APP_MUSCLE.items() for m in ms}

def app_ids(muscles, exclude=()):
    out = []
    for m in muscles:
        k = TO_APP.get(m)
        if k and k not in out and k not in exclude:
            out.append(k)
    return out

UNI = re.compile(r"\b(single[- ](arm|leg)|one[- ](arm|leg)|unilateral|alternating|split squat|lunge|step[- ]up|step[- ]down|pistol|suitcase|bulgarian|cossack|curtsy|b-stance)\b", re.I)
BILATERAL_EQUIP = {"barbell", "trap_bar", "smith_machine", "safety_squat_bar"}

def sidedness(e):
    if UNI.search(e["name_en"]):
        return "u"
    if BILATERAL_EQUIP & set(e["equipment"]) and "landmine_attachment" not in e["equipment"]:
        return "b"
    return None  # not known: don't guess

def equipment(e):
    eq = list(e["equipment"])
    # The dataset files EZ-bar lifts under "barbell"; the name says EZ bar.
    if re.search(r"\bez[- ]bar\b", e["name_en"], re.I) and "ez_bar" not in eq:
        eq = ["ez_bar" if q == "barbell" else q for q in eq]
    return eq

# ------------------------------------------------------------------- build

def build(custom_names=None):
    sections, cardio, exdata = load_builtins()
    builtin = [n for v in sections.values() for n in v] + cardio
    data = json.loads((HERE / "data/fitness_exercise_database.json").read_text())
    groups = list(csv.DictReader((HERE / "data/fitness_muscle_groups.csv").open(encoding="utf-8-sig")))
    dec = json.loads((HERE / "decisions.json").read_text())
    ex = data["exercises"]
    by_id = {e["id"]: e for e in ex}

    errors = []
    same = dec["same"]
    for b, i in same.items():
        if b not in builtin: errors.append(f"decisions: '{b}' is no built-in exercise")
        if i not in by_id: errors.append(f"decisions: unknown import id '{i}'")
    dup_targets = [i for i, c in Counter(same.values()).items() if c > 1]
    if dup_targets: errors.append(f"decisions: import ids used twice: {dup_targets}")
    for b, r in dec["review"].items():
        for i in r["candidates"]:
            if i not in by_id: errors.append(f"review: unknown import id '{i}'")
    for b, i in dec["estimateFrom"].items():
        if i not in by_id: errors.append(f"estimateFrom: unknown import id '{i}'")

    matched = {i: b for b, i in same.items()}
    # Every exact name/alias hit on a built-in must have been decided.
    builtin_norm = {norm(b): b for b in builtin}
    exact, semantic = [], []
    for e in ex:
        hits = {builtin_norm[norm(k)] for k in [e["name_en"]] + e["aliases"] if norm(k) in builtin_norm}
        for b in hits:
            if matched.get(e["id"]) != b:
                errors.append(f"'{e['name_en']}' has the same name as built-in '{b}' but isn't matched to it")
        if e["id"] in matched:
            (exact if matched[e["id"]] in hits else semantic).append((matched[e["id"]], e["id"]))
    lower_builtin = {b.lower() for b in builtin}
    for e in ex:
        if e["id"] not in matched and e["name_en"].lower() in lower_builtin:
            errors.append(f"new exercise '{e['name_en']}' would collide with a built-in name")
    if errors:
        raise SystemExit("\n".join(errors))

    review_of = {}
    for b, r in dec["review"].items():
        for i in r["candidates"]:
            review_of.setdefault(i, b)

    entries, conflicts = [], []
    for e in ex:
        b = matched.get(e["id"])
        name = b or e["name_en"]
        aliases = [a for a in [e["name_en"]] + e["aliases"] if a.lower() != name.lower()]
        out = {
            "i": e["id"], "n": name, "a": aliases, "g": e["muscle_group"], "r": e["body_region"], "e": equipment(e),
            "t": e["exercise_type"], "m": e["movement_pattern"], "pm": e["primary_muscles"], "sm": e["secondary_muscles"],
            "em": e["muscle_emphasis"], "gt": e["training_goals"],
        }
        if e["specialist_review_recommended"]: out["sp"] = 1
        side = sidedness(e)
        if side: out["u"] = side
        if b:
            out["x"] = 1  # existing exercise: its own name and muscle data stay
            old = exdata.get(b)
            if old:
                new_type = e["exercise_type"] if e["exercise_type"] in ("compound", "isolation") else None
                if new_type and old["t"] != new_type:
                    conflicts.append((b, "type", old["t"], e["exercise_type"]))
                imp_p = app_ids(e["primary_muscles"])
                if imp_p and not set(imp_p) & set(old["p"]):
                    conflicts.append((b, "primary muscles", ",".join(old["p"]), ",".join(imp_p)))
        else:
            out["p"] = app_ids(e["primary_muscles"])
            out["s"] = app_ids(e["secondary_muscles"], exclude=out["p"])
            if e["id"] in review_of: out["rv"] = review_of[e["id"]]
        entries.append(out)

    catalog = {
        "_generated": "by tools/exercise-import/build.py from the curated dataset (schema %s); do not edit by hand" % data["schema_version"],
        "groups": [{"en": g["name_en"], "nl": g["name_nl"], "status": g["status"].split(";")[0]} for g in groups],
        "estimateFrom": dec["estimateFrom"],
        "exercises": entries,
    }

    new = [x for x in entries if not x.get("x")]
    report = {
        "original": len(builtin),
        "original_strength": len(builtin) - len(cardio),
        "candidates": len(ex),
        "exact": exact,
        "semantic": semantic,
        "review": dec["review"],
        "new": len(new),
        "new_review": [x for x in new if x.get("rv")],
        "specialist": [x["n"] for x in entries if x.get("sp")],
        "excluded_groups": [g["name_en"] for g in groups if not g["status"].startswith("included")],
        "excluded_exercises": [e["name_en"] for e in ex if e["muscle_group"] not in {g["name_en"] for g in groups if g["status"].startswith("included")}],
        "conflicts": conflicts,
        "final": len(builtin) + len(new),
        "no_match": [b for b in builtin if b not in same and b not in dec["review"]],
    }
    if custom_names is not None:
        cat_norm = {}
        for x in entries:
            for k in [x["n"]] + x["a"]:
                cat_norm.setdefault(norm(k), x["n"])
        report["custom_overlap"] = sorted((c, cat_norm[norm(c)]) for c in custom_names if norm(c) in cat_norm)
    return catalog, report


def write_report(r):
    L = []
    L.append("# Import van de oefeningendataset: rapport\n")
    L.append("Gegenereerd door `tools/exercise-import/build.py`. Niets in de bestaande bibliotheek of in gebruikersgegevens is gewijzigd: de nieuwe oefeningen staan in een apart bestand (`features/exercises/library/catalog.json`).\n")
    L.append("| | Aantal |\n|---|---|")
    L.append(f"| Oefeningen in de app vóór de import (ingebouwd, incl. {r['original'] - r['original_strength']} cardio) | {r['original']} |")
    L.append(f"| Kandidaten in de dataset | {r['candidates']} |")
    L.append(f"| Exacte dubbelen (zelfde naam of alias) | {len(r['exact'])} |")
    L.append(f"| Inhoudelijke dubbelen (zelfde oefening, andere naam) | {len(r['semantic'])} |")
    L.append(f"| Twijfelgevallen (apart gehouden, te controleren) | {len(r['review'])} ingebouwde oefeningen, {len(r['new_review'])} kandidaten |")
    L.append(f"| Nieuw toegevoegd | {r['new']} |")
    L.append(f"| Bestaande oefeningen behouden | {r['original']} (alle) |")
    L.append(f"| Uitgesloten (geen algemene fitness) | {len(r['excluded_exercises'])} oefeningen; groepen: {', '.join(r['excluded_groups'])} |")
    L.append(f"| Specialist aanbevolen (aparte categorie) | {len(r['specialist'])} |")
    L.append(f"| Afwijkende gegevens bij bestaande oefeningen | {len(r['conflicts'])} |")
    L.append(f"| Totaal na de import | {r['final']} |\n")
    L.append("## Exacte dubbelen\n")
    L += [f"- {b} ← `{i}`" for b, i in r["exact"]]
    L.append("\n## Inhoudelijke dubbelen\n")
    L.append("Bestaande naam blijft; de naam uit de dataset wordt een zoekalias.\n")
    L += [f"- {b} ← `{i}`" for b, i in r["semantic"]]
    L.append("\n## Twijfelgevallen\n")
    L.append("Niet samengevoegd. De varianten uit de dataset staan als eigen oefening in de bibliotheek.\n")
    L += [f"- **{b}**: {', '.join('`'+c+'`' for c in v['candidates'])}. {v['why']}" for b, v in r["review"].items()]
    L.append("\n## Ingebouwd zonder tegenhanger in de dataset\n")
    L.append(", ".join(r["no_match"]) + "\n")
    L.append("## Afwijkende gegevens (bestaande waarde behouden)\n")
    L += [f"- {b}: {what}: app `{old}`, dataset `{new}`" for b, what, old, new in r["conflicts"]] or ["- geen"]
    L.append("\n## Specialist aanbevolen\n")
    L.append("Staan in een eigen categorie en zijn standaard verborgen in de bibliotheek.\n")
    L.append(", ".join(r["specialist"]) + "\n")
    return "\n".join(L)


if __name__ == "__main__":
    args = sys.argv[1:]
    custom = None
    if "--custom" in args:
        custom = json.loads(Path(args[args.index("--custom") + 1]).read_text())
    catalog, report = build(custom)
    text = write_report(report)
    if "--dry-run" in args:
        print(text)
    else:
        (LIB / "catalog.json").write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n")
        (HERE / "REPORT.md").write_text(text)
        print(f"catalog.json: {len(catalog['exercises'])} entries, {report['new']} new; total {report['final']}")
    if custom is not None:
        print("\nEigen oefeningen die op een bibliotheekoefening lijken (niets gewijzigd):")
        for c, n in report["custom_overlap"]:
            print(f"  {c}  ~  {n}")
