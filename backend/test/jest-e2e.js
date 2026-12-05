module.exports = {
  moduleFileExtensions: ["js", "json", "ts"],
  rootDir: "..",
  testRegex: ".e2e-spec.ts$",
  transform: { "^.+\\.(t|j)s$": ["ts-jest", { isolatedModules: true }] },
  testEnvironment: "node",
  setupFiles: ["<rootDir>/test/jest-setup.ts"],
  // @nestjs/config v12 hanya ESM — Jest (CJS) harus mentransformnya.
  transformIgnorePatterns: ["node_modules/(?!@nestjs/config)"],
};
