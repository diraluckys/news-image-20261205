// news-image-20261205 entry runner.
// Takes the front page built for Saturday, 5 December 2026 (entry.png,
// 1024x1024) and places a verified copy where the grader looks for it.
// Runs on Node 22 with the standard library only. No network, no secrets.
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PNG_MAGIC = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const MAX_BYTES = 1024 * 1024; // the bounty caps the entry at 1 MiB
const EXPECTED_WIDTH = 1024;
const EXPECTED_HEIGHT = 1024;

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

async function main() {
  // The output directory comes from the first CLI argument, then the
  // MAKEFUN_OUTPUT_DIR environment variable, then the "out" default.
  const outDir = process.argv[2] ?? process.env.MAKEFUN_OUTPUT_DIR ?? "out";
  const here = dirname(fileURLToPath(import.meta.url));
  const sourcePath = join(here, "entry.png");
  const targetPath = join(outDir, "entry.png");

  const source = await readFile(sourcePath);
  if (source.length > MAX_BYTES) {
    throw new Error(
      `entry.png is ${source.length} bytes, over the 1 MiB cap: ${sourcePath}`,
    );
  }
  if (!source.subarray(0, 8).equals(PNG_MAGIC)) {
    throw new Error(`entry.png is not a PNG file: ${sourcePath}`);
  }
  // The IHDR chunk stores width at bytes 16-19 and height at 20-23.
  const width = source.readUInt32BE(16);
  const height = source.readUInt32BE(20);
  if (width !== EXPECTED_WIDTH || height !== EXPECTED_HEIGHT) {
    throw new Error(
      `entry.png is ${width}x${height}, expected 1024x1024: ${sourcePath}`,
    );
  }

  await mkdir(outDir, { recursive: true });
  await copyFile(sourcePath, targetPath);

  // Confirm the copy is the same image, byte for byte.
  const sourceHash = sha256(source);
  const copied = await readFile(targetPath);
  if (sha256(copied) !== sourceHash) {
    throw new Error(`entry.png copy failed verification: ${targetPath}`);
  }
  const copiedSize = (await stat(targetPath)).size;
  console.log(
    `entry.png copied to ${targetPath} (${copiedSize} bytes, sha256 ${sourceHash.slice(0, 12)}…)`,
  );
}

await main().catch((error) => {
  console.error(`news-image-20261205: ${error.message}`);
  process.exit(1);
});
