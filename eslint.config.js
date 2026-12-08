import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["dist/**", "node_modules/**", "backend/target/**", ".github/modernize/**"]
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}", "functions/**/*.{js,mjs}"],
    languageOptions: {
      globals: globals.browser
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh
    },
    rules: {
      ...reactHooks.configs.flat.recommended.rules,
      ...reactRefresh.configs.vite.rules,
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": ["error", {
        argsIgnorePattern: "^_",
        varsIgnorePattern: "^_"
      }],
      "no-undef": "off",
      "no-control-regex": "off",
      "prefer-const": "off",
      "preserve-caught-error": "off",
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/refs": "off",
      "react-hooks/static-components": "off",
      "react-refresh/only-export-components": "off"
    }
  },
  {
    files: ["tests/**/*.mjs", "scripts/**/*.mjs", "api/**/*.js", "functions/**/*.{js,mjs}", "eslint.config.js"],
    languageOptions: {
      globals: globals.node
    },
    rules: {
      "no-undef": "off"
    }
  }
);
