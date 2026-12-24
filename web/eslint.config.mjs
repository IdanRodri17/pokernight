import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
  ]),
  {
    rules: {
      // Older screens load data with useEffect + setState, which this rule flags.
      // New code uses useApi (lib/use-api.ts); keep the rest visible as warnings
      // until those screens move over.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);

export default eslintConfig;
