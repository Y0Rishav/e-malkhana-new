import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { getUploadRootPath } from "./env";

const day = 86_400_000;
const istOffset = 330 * 60_000;

// The first enabled homepage request fixes the date across restarts and workers.
export async function curtainDeadline(now = Date.now()): Promise<number | null> {
  if (process.env.LAUNCH_DAY?.trim().toLowerCase() !== "true") return null;

  const midnight = (Math.floor((now + istOffset) / day) + 1) * day - istOffset;
  try {
    const root = getUploadRootPath();
    const marker = path.join(root, ".inauguration-end");
    await mkdir(root, { recursive: true });
    try {
      await writeFile(marker, String(midnight), { flag: "wx", mode: 0o600 });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      if ((await readFile(marker, "utf8")) !== String(midnight)) return null;
    }
    return midnight;
  } catch {
    console.error("Inauguration disabled. Check persistent UPLOAD_ROOT access.");
    return null;
  }
}
