import { antelopeKnipConfig } from "@antelopejs/tooling-configs/knip";

/**
 * `ajs module test` runs these compiled suites and builds its test project from
 * `src/antelope.test.ts`. The whole compiled tree ships in the package, and the
 * modules implementing this interface run it as their conformance suite. The
 * `*.untyped.spec.js` suites feed values the types forbid, so they stay
 * untyped JavaScript.
 */
const conformanceSuites = [
  "src/tests/**/*.test.ts",
  "src/tests/**/*.untyped.spec.js",
  "src/antelope.test.ts",
];

/**
 * No import Knip can follow reaches these files: `datasets/index.ts` is the
 * barrel a suite can pull the whole set from, while `datasets/codec_fields.ts`
 * and `type_checks.ts` only have to keep type-checking.
 */
const fixtures = ["src/tests/datasets/**/*.ts", "src/tests/type_checks.ts"];

export default antelopeKnipConfig({
  entry: [...conformanceSuites, ...fixtures],
});
