import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
if (!existsSync("node_modules")) {
  const result = spawnSync(process.execPath, [process.env.npm_execpath, "ci"], {
    stdio: "inherit",
  });
  if (result.error) console.error(result.error.message);
  process.exit(result.status ?? 1);
}
