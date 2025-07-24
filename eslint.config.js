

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
    },
    rules: {
      "no-unused-vars": ["error", { "args": "none" }],
      "no-undef": "error",
      "no-console": "off"
    }
  }
]; 