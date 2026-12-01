import { rename } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";

// Windows can temporarily hold a file open while a concurrent reader closes it.
// Keep the original intact, retry briefly, and still fail when replacement is unavailable.
export async function replaceFile(temporary, destination) {
  for (let attempt = 0; ; attempt++) {
    try { await rename(temporary, destination); return; }
    catch (error) {
      if (process.platform !== "win32" || !["EPERM", "EACCES", "EBUSY"].includes(error.code) || attempt >= 7) throw error;
      await delay(15 * (attempt + 1));
    }
  }
}
