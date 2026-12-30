import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const files = (await readdir("dist/assets")).map((file) => `/assets/${file}`);
files.push(
  ...(await readdir("dist/media/exercises")).map(
    (file) => `/media/exercises/${file}`,
  ),
);
const source = await readFile("public/sw.js", "utf8");
const version = createHash("sha256")
  .update(JSON.stringify(files))
  .digest("hex")
  .slice(0, 12);
await writeFile(
  "dist/sw.js",
  source
    .replace(/const CACHE = [^;]+;/, `const CACHE = "stronger-me-${version}";`)
    .replace(
      "const SHELL = [",
      `const SHELL = [${files.map((f) => JSON.stringify(f)).join(",")},`,
    ),
);
console.log(
  `PWA: ${files.length} build assets included in offline cache (${version}).`,
);
