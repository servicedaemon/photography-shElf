// Directory listing for the /api/list-dir route. Pure-ish function: takes
// an absolute path, returns the response shape the route serves. Pulled
// out of routes/config.js so the camera-card fallback path (the v1.5.1 fix
// for DCIM/100EOS5D layouts) has unit-test coverage independent of the
// HTTP plumbing.
//
// Recognizes three layouts inside `absPath`:
//   1. Loose images at the root (counted into rootImageCount).
//   2. "YYYY-MM - Name/" shoot folders containing keeps/rejects/unsorted/
//      favorites/edited subfolders → emitted as a shoot entry.
//   3. "Keeps - MM-YYYY - Name/" + "Rejects - MM-YYYY - Name/" siblings
//      (flat sort output layout) → grouped into a single shoot entry.
//
// Any remaining directory that holds images directly is surfaced as an
// otherFolder. Directories with no loose images fall through to a 2-level
// findImageFolders walk so camera-card roots (DCIM/100EOS5D/*.CR3) and
// hand-organized archives (archive/vietnam/*.JPG) become pickable instead
// of disappearing.

import fs from 'fs';
import path from 'path';
import { normalizeSubfolderRole } from './stages.js';
import { IMAGE_RE, countImages, findImageFolders } from './image-discovery.js';

const SORT_FOLDER_RE = /^(Keeps|Favorites|Rejects|Unsorted)\s*-\s*(\d{2}-\d{4})\s*-\s*(.+)$/i;

export function listDirectory(absPath) {
  let rootImageCount = 0;
  const entries = fs.readdirSync(absPath, { withFileTypes: true });
  const shoots = [];
  const sortGrouped = new Map();
  const otherFolders = [];

  for (const entry of entries) {
    if (entry.isFile() && IMAGE_RE.test(entry.name)) {
      rootImageCount++;
    }
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;

    const subPath = path.join(absPath, entry.name);

    // Check for "Keeps/Rejects/Unsorted - MM-YYYY - Name" pattern
    const sortMatch = entry.name.match(SORT_FOLDER_RE);
    if (sortMatch) {
      const [, type, date, name] = sortMatch;
      const key = `${date} - ${name}`;
      if (!sortGrouped.has(key)) {
        sortGrouped.set(key, { date, name, folders: {} });
      }
      sortGrouped.get(key).folders[type.toLowerCase()] = {
        path: subPath,
        count: countImages(subPath),
      };
      continue;
    }

    // Check if this folder contains keeps/rejects/unsorted subfolders (shoot directory).
    // Subfolder name matching is forgiving — variants like "Favorites ",
    // "favorite", or "Favs" all map to the same canonical role via
    // normalizeSubfolderRole, so hand-edited shoots from the wild still
    // register correctly.
    let subEntries;
    try {
      subEntries = fs.readdirSync(subPath, { withFileTypes: true });
    } catch {
      continue;
    }

    const recognizedSubs = subEntries
      .filter((e) => e.isDirectory())
      .map((e) => ({ name: e.name, role: normalizeSubfolderRole(e.name) }))
      .filter((s) => s.role !== null);

    const hasSortSubs = recognizedSubs.length > 0;

    if (hasSortSubs) {
      // It's a shoot folder like "2026-03 - Rooftop Portraits". Each recognized
      // subfolder lands in the canonical-role slot regardless of how the
      // user spelled or cased it on disk.
      const folders = {};
      for (const { name, role } of recognizedSubs) {
        const folderPath = path.join(subPath, name);
        folders[role] = { path: folderPath, count: countImages(folderPath) };
      }
      // Also count loose images at root of shoot folder
      const rootCount = countImages(subPath);
      shoots.push({ name: entry.name, path: subPath, folders, rootCount });
    } else {
      // Plain folder — check if it has images directly.
      const count = countImages(subPath);
      if (count > 0) {
        otherFolders.push({ name: entry.name, path: subPath, imageCount: count });
      } else {
        // No images directly — but the folder might still hold a camera-card
        // layout (DCIM/100EOS5D/IMG_*.CR3) or a user's nested archive
        // (2024/Vietnam/IMG_*.JPG). Walk a couple levels deeper and surface
        // anything image-bearing as its own pickable folder. Pre-v1.5.1
        // these were invisible and pointing the picker at a card root
        // returned "No images or shoots found."
        const nested = findImageFolders(subPath, entry.name, 2);
        for (const folder of nested) {
          otherFolders.push({
            name: folder.relName,
            path: folder.path,
            imageCount: folder.imageCount,
          });
        }
      }
    }
  }

  // Convert sort-grouped folders into shoots too
  for (const [, group] of sortGrouped) {
    shoots.push({
      name: group.name,
      date: group.date,
      path: null,
      folders: group.folders,
      rootCount: 0,
    });
  }

  // Sort shoots by name descending (newest dated names first)
  shoots.sort((a, b) => b.name.localeCompare(a.name));

  return { path: absPath, rootImageCount, shoots, otherFolders };
}
