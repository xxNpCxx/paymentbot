import unusedImports from "eslint-plugin-unused-imports";

export default [
  {
    files: ["**/*.js"],
    languageOptions: {
      ecmaVersion: 2021,
      sourceType: "module",
      globals: {
        console: "readonly",
        process: "readonly",
        setTimeout: "readonly",
        setInterval: "readonly",
        fetch: "readonly"
      }
    },
    plugins: {
      "unused-imports": unusedImports
    },
    rules: {
      "no-unused-vars": ["error", { "args": "none" }],
      "unused-imports/no-unused-imports": "error",
      "no-undef": "error",
      "no-console": "off"
    }
  }
]; 