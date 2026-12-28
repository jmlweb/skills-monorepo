import { defineConfig } from "vitest/config";
// Workers inherit this process's env, so stripping here covers every test.
import "../../scripts/strip-git-env.mjs";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    // Many tests spawn the CLI or a gh stub several times; on a busy machine 5s is not enough.
    testTimeout: 20_000,
  },
});
