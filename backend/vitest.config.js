import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig } from "vitest/config";

// טוען את .env.test (מחוץ ל-git) ומעביר את המשתנים לבדיקות
const envFile = new URL("./.env.test", import.meta.url);
if (!existsSync(envFile)) {
  console.warn("backend/.env.test not found - API tests need it (variables listed in CLAUDE.md)");
}
const env = existsSync(envFile) ? parseEnv(readFileSync(envFile, "utf8")) : {};

export default defineConfig({
  test: {
    env,
    // הבדיקות חולקות את אותו משתמש בדיקה, אז לא מריצים קבצים במקביל
    fileParallelism: false,
    testTimeout: 15000,
    hookTimeout: 30000,
  },
});
