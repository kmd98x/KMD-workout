/**
 * Head with a ponytail for the female muscle figures (front and back).
 * Drawn for this app (Martina's wish: a head "zoals op mijn foto", a woman
 * with a ponytail); the body and muscle shapes stay those of
 * react-native-body-highlighter. Coordinates are those of
 * FEMALE_FRONT_VIEWBOX / FEMALE_BACK_VIEWBOX.
 */

const FRONT_TAIL =
  "M 257 142 C 235 162, 229 216, 243 270 C 252 254, 260 230, 267 198 C 261 182, 256 162, 257 142 Z";
const FRONT_HAIR =
  "M 271 204 C 254 174, 253 121, 282 96 C 300 80, 341 80, 359 96 C 388 121, 387 174, 370 204 C 369 174, 367 133, 351 116 C 340 106, 330 104, 325 104 C 318 113, 305 120, 291 128 C 278 141, 273 168, 271 204 Z";
const FRONT_FACE =
  "M 271 204 C 278 223, 296 239, 320.5 247 C 345 239, 363 223, 370 204 C 369 174, 367 133, 351 116 C 340 106, 330 104, 325 104 C 318 113, 305 120, 291 128 C 278 141, 273 168, 271 204 Z";
const BACK_HAIR =
  "M 1142.5 90 C 1178 90, 1197 120, 1197 158 C 1197 190, 1190 212, 1178 228 C 1166 222, 1154 216, 1142.5 216 C 1131 216, 1119 222, 1107 228 C 1095 212, 1088 190, 1088 158 C 1088 120, 1107 90, 1142.5 90 Z";
const BACK_TAIL =
  "M 1135 214 C 1129 232, 1133 252, 1142.5 272 C 1152 252, 1156 232, 1150 214 C 1145 212, 1140 212, 1135 214 Z";
const BACK_TIE = "M 1134 216 L 1151 216";

/** Clip for the body outline: everything except the old head, so its
 * outline does not show around the new one. Use with clipRule="evenodd". */
export const OUTLINE_CLIP = {
  front: "M -60 -60 H 700 V 1520 H -60 Z M 236 60 H 406 V 242 H 236 Z",
  back: "M 700 -60 H 1600 V 1520 H 700 Z M 1092 60 H 1194 V 228 H 1092 Z",
} as const;

export function FigureHead({
  side,
  skin,
  hair,
  stroke,
  strokeWidth,
  nonScaling,
}: {
  side: "front" | "back";
  skin: string;
  hair: string;
  stroke: string;
  strokeWidth: number;
  /** Keep the line width the same at any size (small figures). */
  nonScaling?: boolean;
}) {
  const line = {
    stroke,
    strokeWidth,
    strokeLinejoin: "round" as const,
    strokeLinecap: "round" as const,
    vectorEffect: nonScaling ? ("non-scaling-stroke" as const) : undefined,
  };
  if (side === "front") {
    return (
      <g aria-hidden="true">
        <path d={FRONT_TAIL} fill={hair} {...line} />
        <path d={FRONT_HAIR} fill={hair} {...line} />
        <path d={FRONT_FACE} fill={skin} {...line} />
      </g>
    );
  }
  return (
    <g aria-hidden="true">
      <path d={BACK_HAIR} fill={hair} {...line} />
      <path d={BACK_TAIL} fill={hair} {...line} />
      <path d={BACK_TIE} fill="none" {...line} />
    </g>
  );
}
