import path from 'path';
import fs from 'fs';

// Pure helper: pick a destination path that doesn't already exist by
// appending `-2`, `-3`, … before the extension. Shared by sorting routes and lib/move.js.
export function uniqueDest(dir, filename) {
  const candidate = path.join(dir, filename);
  if (!fs.existsSync(candidate)) return candidate;

  const ext = path.extname(filename);
  const stem = path.basename(filename, ext);
  for (let n = 2; n < 10000; n++) {
    const next = path.join(dir, `${stem}-${n}${ext}`);
    if (!fs.existsSync(next)) return next;
  }
  // Fall through if 10000 collisions exist — astonishing, just overwrite.
  return candidate;
}
