import { readFileSync, writeFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const indexPath = resolve(__dirname, "../../lib/api-zod/src/index.ts");

const content = readFileSync(indexPath, "utf8");
const fixed = content.replace(
  /^export \* from "\.\/generated\/types";$/m,
  'export type * from "./generated/types";'
);

writeFileSync(indexPath, fixed, "utf8");
console.log("Fixed api-zod index.ts: types export is now type-only");
