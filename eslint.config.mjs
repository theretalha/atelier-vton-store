import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // The repository pattern, enforced: only src/lib/repository may touch catalogue data.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/lib/repository/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["**/data/products.json"], message: "Import productRepo from @/lib/repository instead." }] },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
