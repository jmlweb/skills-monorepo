import { defineConfig } from "vitest/config";
// Workers inherit this process's env, so stripping here covers every test.
import "../../scripts/strip-git-env.mjs";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
});
