// Which picture a Stage wears (5 Dec 2026, his ask: "each unit is different ... create that custom illustration for each
// unit, exactly like Brilliant, in a consistent way of design"). A Stage is named by its unit's English name (the owner
// can rename units, so the rules read the name's words, not a fixed list); the same topic wears the same picture in every
// grade (Fractions in Grade 6 and Grade 9), a unit's "II" wears its topic's second picture, the Prediction Paper its own.
// Pure: the tests run every unit of the syllabus through it (tests/topics.test.ts). The pictures: assets/units/, drawn by
// design/units/ (Blender, one look for all).

/** A topic's picture key: the rules below, in order; the first that matches wins. */
const RULES: [RegExp, string][] = [
  [/revision/, "revision"],
  [/circle theorem/, "circletheorems"],
  [/cyclic quadrilateral/, "cyclicquad"],
  [/tangent/, "tangents"],
  [/chord/, "chords"],
  [/angles? in a circle/, "circleangles"],
  [/circumference/, "circumference"],
  [/^circles?$/, "circle"],
  [/elevation|depression/, "elevation"],
  [/polygon/, "polygons"],
  [/angles of a triangle/, "triangleangles"],
  [/parallelogram/, "parallelograms"],
  [/between parallel/, "areapar"],
  [/parallel/, "parallel"],
  [/^angles?$/, "angles"],
  [/symmetry/, "symmetry"],
  [/tessellation/, "tessellation"],
  [/congruen/, "congruence"],
  [/equiangular|similar/, "similar"],
  [/mid-?point/, "midpoint"],
  [/pythagoras/, "pythagoras"],
  [/trigonometry/, "trig"],
  [/theorems on rectilinear/, "theorems"],
  [/rectilinear/, "rectilinear"],
  [/^triangles?\b/, "triangles"],
  [/^loci$/, "loci"],
  [/construction|loci/, "construction"],
  [/scale diagram/, "scale"],
  [/direction/, "directions"],
  [/axiom/, "axioms"],
  [/cartesian/, "cartesian"],
  [/number line/, "numberline"],
  [/distance.{0,3}time/, "dtgraph"],
  [/straight line/, "line"],
  [/simultaneous/, "simultaneous"],
  [/quadratic equation/, "quadratic"],
  [/factors of quadratic/, "quadfactors"],
  [/factors of algebraic|^factors$/, "algfactors"],
  [/common multiple of algebraic/, "lcmalg"],
  [/common multiple/, "lcm"],
  [/multiple/, "factors"],
  [/algebraic fraction/, "algfractions"],
  [/inequalit/, "inequalities"],
  [/binomial/, "binomial"],
  [/algebraic symbol/, "algsymbols"],
  [/substitut/, "substitution"],
  [/algebraic expression/, "algebra"],
  [/^equations?\b/, "equations"],
  [/formula/, "formulae"],
  [/graph/, "graphs"],
  [/matri/, "matrices"],
  [/arithmetic and geometric/, "apgp"],
  [/arithmetic progression/, "ap"],
  [/geometric progression/, "gp"],
  [/number pattern|types of numbers/, "patterns"],
  [/binary/, "binary"],
  [/real number/, "realnumbers"],
  [/square root/, "sqroot"],
  [/volume and logarithm/, "volumelog"],
  [/logarithm/, "logs"],
  [/indices|index/, "indices"],
  [/scientific/, "scinot"],
  [/estimat|rounding/, "estimation"],
  [/place value/, "placevalue"],
  [/whole number/, "wholeops"],
  [/calculator/, "calculator"],
  [/directed/, "directed"],
  [/fractions? \(multipl|multiply and divide/, "fractions2"],
  [/fraction/, "fractions"],
  [/decimal/, "decimals"],
  [/percent/, "percent"],
  [/inverse proportion/, "inverse"],
  [/proportion/, "proportion"],
  [/ratio/, "ratio"],
  [/speed/, "speed"],
  [/rate/, "rates"],
  [/compound interest/, "compound"],
  [/interest/, "interest"],
  [/tax/, "taxes"],
  [/share/, "shares"],
  [/perimeter/, "perimeter"],
  [/surface area/, "surface"],
  [/area/, "area"],
  [/volume|capacity/, "volume"],
  [/prism/, "prism"],
  [/cylinder/, "cylinder"],
  [/solid/, "solids"],
  [/liquid/, "liquid"],
  [/mass|weight/, "mass"],
  [/length/, "length"],
  [/\btime\b/, "time"],
  [/tree diagram|grid/, "tree"],
  [/sets? and probabilit/, "setsprob"],
  [/probabilit|likelihood/, "probability"],
  [/^sets?$|\bsets\b/, "sets"],
  [/frequency|statistic/, "stats"],
  [/collect/, "datacollect"],
  [/interpret/, "datainterp"],
  [/data/, "datarep"],
];

/** A part of a topic ("Triangles II", "Logarithms II"): its topic's second picture. */
const SECOND = /\b(ii|2)\s*$/;

/** The picture key of a Stage: from its English name; the Prediction Paper has its own; "generic" when nothing fits. */
export function topicOf(w: { en: string; pp?: boolean }): string {
  if (w.pp) return "prediction";
  const name = w.en.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
  const bare = name.replace(/\s+(i{1,3}|[123])$/, "");
  for (const [re, key] of RULES) {
    if (re.test(bare)) return SECOND.test(name) ? `${key}2` : key;
  }
  return "generic";
}

/**
 * A key with no picture of its own wears a close one (a topic's second picture its first, a rare topic its family's):
 * every key always has a picture.
 */
export const ALIAS: Record<string, string> = {
  triangles2: "triangles",
  parallelograms2: "parallelograms",
  logs2: "logs",
  indices2: "indices",
  circletheorems: "circleangles",
  theorems: "parallelograms",
  areapar: "parallelograms",
  volumelog: "logs",
  loci: "construction",
  inverse: "proportion",
};

/** The picture a key wears, among the drawn ones (`have`): itself, its alias, then the generic one. */
export function artKey(key: string, have: (k: string) => boolean): string {
  if (have(key)) return key;
  const a = ALIAS[key] ?? (key.endsWith("2") ? key.slice(0, -1) : undefined);
  if (a && have(a)) return a;
  return have("generic") ? "generic" : key;
}
