// Moving photos between a shoot's folders (v1.6+ drag-to-folder).
//
// One photo = the image file plus any XMP sidecars sitting next to it, so
// Lightroom/darktable edits travel with the raw instead of being orphaned
// in the old folder.

import path from 'path';
import fs from 'fs';
import { uniqueDest } from './unique-dest.js';
import { VALID_FILENAME } from './validate.js';
import { DELIVERY_RE } from './formats.js';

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
  // A RAW+JPG pair shares DSC_1044.xmp, and it holds the raw's edits
  // (editors write a JPEG's edits into the JPEG itself). So the raw takes it
  // wherever the JPEG goes, and a JPEG or TIFF only takes it when no other
  // photo with that stem is left. Two raws with one stem (a NEF and its DNG)
  // leave it to whichever moves last. darktable's DSC_1044.NEF.xmp is never
  // ambiguous.
  const sameStem = entries.filter(
    (e) => e !== filename && VALID_FILENAME.test(e) && path.basename(e, path.extname(e)) === stem,
  );
  const stemShared = DELIVERY_RE.test(filename)
    ? sameStem.length > 0
    : sameStem.some((e) => !DELIVERY_RE.test(e));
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

// Move the XMP sidecars of `filename` from `fromDir` into `toDir`, once
// the photo itself has landed there as `finalName`. Used by drag moves and
// by every Sort path, so sidecars follow their photo however it moves.
// Best-effort: a sidecar that fails to move stays put, and one whose target
// name is taken is left alone so nobody's edits get overwritten.
// Returns the { from, to } moves it made, for undo.
export function moveSidecars(fromDir, filename, toDir, finalName = filename) {
  const moves = [];
  const oldStem = path.basename(filename, path.extname(filename));
  const newStem = path.basename(finalName, path.extname(finalName));
  for (const sc of sidecarsFor(fromDir, filename)) {
    // Keep the sidecar paired if the image picked up a -2 suffix.
    const renamed = sc.startsWith(filename)
      ? finalName + sc.slice(filename.length)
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
  return moves;
}

// Move `filename` (and its sidecars) from `fromDir` into `toDir`. Never
// overwrites: a name collision gets the same -2/-3 suffix sort uses.
// Returns { from, to } absolute paths for the image, plus moved sidecars,
// so the caller can record an undo entry.
export function movePhoto(fromDir, filename, toDir) {
  const src = path.join(fromDir, filename);
  if (!fs.existsSync(src)) throw new Error('source file missing');
  const dest = uniqueDest(toDir, filename);
  relocate(src, dest);
  const finalName = path.basename(dest);
  const sidecarMoves = moveSidecars(fromDir, filename, toDir, finalName);
  return { finalName, moves: [{ from: src, to: dest, photo: true }, ...sidecarMoves] };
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
