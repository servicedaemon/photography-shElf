// Custom per-folder photo order (v1.6+ drag-to-reorder).
//
// The order lives in ~/.shelf/orders/<hash>.json as a plain array of
// filenames, NOT in the filenames themselves. Renaming files to encode
// order (001_DSC_1044.NEF) would break Lightroom catalogs + XMP sidecar
// pairing, and the filesystem-as-truth rule is about WHICH folder a photo
// lives in, not where it sits in a grid.

import path from 'path';
import fs from 'fs';
import { CONFIG_DIR, atomicWrite, keyFor } from './state.js';

const ORDER_DIR = path.join(CONFIG_DIR, 'orders');
fs.mkdirSync(ORDER_DIR, { recursive: true });

function orderFileFor(source) {
  return path.join(ORDER_DIR, `${keyFor(source)}.json`);
}

export function getOrder(source) {
  try {
    const data = JSON.parse(fs.readFileSync(orderFileFor(source), 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function setOrder(source, order) {
  atomicWrite(orderFileFor(source), JSON.stringify(order));
}

// Pure: arrange `files` (alphabetical, as read from disk) by `saved`.
//
// - Files in `saved` keep the user's arrangement.
// - Files in `saved` that no longer exist are dropped.
// - Files NOT in `saved` (just dragged in from another folder, freshly
//   converted, copied in via Finder) slot in after their alphabetical
//   predecessor, so a DSC_1044 moved into KEEPS lands next to DSC_1043
//   instead of piling up at the end. With no saved order this is just
//   the alphabetical list.
export function applyOrder(files, saved) {
  if (!Array.isArray(saved) || saved.length === 0) return files.slice();
  const present = new Set(files);
  const result = saved.filter((f) => present.has(f));
  const known = new Set(result);

  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    if (known.has(f)) continue;
    // Nearest alphabetical predecessor that's already placed.
    let at = 0;
    for (let j = i - 1; j >= 0; j--) {
      const idx = result.indexOf(files[j]);
      if (idx >= 0) {
        at = idx + 1;
        break;
      }
    }
    result.splice(at, 0, f);
    known.add(f);
  }
  return result;
}
