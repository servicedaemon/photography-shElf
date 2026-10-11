// Moving photos between a shoot's folders (v1.6+ drag-to-folder).
//
// One photo = the image file plus any XMP sidecars sitting next to it, so
// Lightroom/darktable edits travel with the raw instead of being orphaned
// in the old folder.

import path from 'path';
import fs from 'fs';
import { uniqueDest } from './unique-dest.js';
import { VALID_FILENAME } from './validate.js';

// Sidecar naming conventions seen in the wild:
//   DSC_1044.xmp / DSC_1044.XMP   (Adobe)
//   DSC_1044.NEF.xmp              (darktable)
export function sidecarsFor(dir, filename) {
  const stem = path.basename(filename, path.extname(filename));
  const out = [];
  let entries;
  try {
    entries = fs.readdirSync(dir);
  } catch {
    return out;
  }
  // A RAW+JPG pair shares DSC_1044.xmp; it belongs to whichever file is
  // left behind, so only take the stem-form sidecar if this photo is the
  // last one with that stem. (darktable's DSC_1044.NEF.xmp is unambiguous.)
  const stemShared = entries.some(
    (e) => e !== filename && VALID_FILENAME.test(e) && path.basename(e, path.extname(e)) === stem,
  );
  for (const e of entries) {
    const lower = e.toLowerCase();
    if (lower === `${filename}.xmp`.toLowerCase()) out.push(e);
    else if (!stemShared && lower === `${stem}.xmp`.toLowerCase()) out.push(e);
  }
  return out;
}

// rename() is atomic + instant on the same volume; across volumes (camera
// card → library) it throws EXDEV and we fall back to copy-then-delete.
function relocate(src, dest) {
  try {
    fs.renameSync(src, dest);
  } catch (e) {
    if (e.code !== 'EXDEV') throw e;
    fs.copyFileSync(src, dest);
    fs.unlinkSync(src);
  }
}

// Move `filename` (and its sidecars) from `fromDir` into `toDir`. Never
// overwrites: a name collision gets the same -2/-3 suffix sort uses.
// Returns { from, to } absolute paths for the image, plus moved sidecars,
// so the caller can record an undo entry.
export function movePhoto(fromDir, filename, toDir) {
  const src = path.join(fromDir, filename);
  if (!fs.existsSync(src)) throw new Error('source file missing');
  const dest = uniqueDest(toDir, filename);
  const sidecars = sidecarsFor(fromDir, filename);
  relocate(src, dest);

  const moves = [{ from: src, to: dest, photo: true }];
  const oldStem = path.basename(filename, path.extname(filename));
  const newName = path.basename(dest);
  const newStem = path.basename(newName, path.extname(newName));
  for (const sc of sidecars) {
    // Keep the sidecar paired if the image picked up a -2 suffix.
    const renamed = sc.startsWith(filename)
      ? newName + sc.slice(filename.length)
      : newStem + sc.slice(oldStem.length);
    const scDest = path.join(toDir, renamed);
    if (fs.existsSync(scDest)) continue; // never clobber someone's edits
    try {
      relocate(path.join(fromDir, sc), scDest);
      moves.push({ from: path.join(fromDir, sc), to: scDest });
    } catch {
      /* sidecar is best-effort; the photo itself already moved */
    }
  }
  return { finalName: newName, moves };
}

// Reverse a recorded move list (undo). Skips anything that's been moved
// again or whose original slot got reoccupied, rather than overwriting.
// Returns how many photos (entries flagged `photo`) made it back.
export function revertMoves(moves) {
  let restored = 0;
  for (const { from, to, photo } of [...moves].reverse()) {
    if (!fs.existsSync(to) || fs.existsSync(from)) continue;
    try {
      relocate(to, from);
      if (photo) restored++;
    } catch {
      /* leave it where it is */
    }
  }
  return restored;
}
