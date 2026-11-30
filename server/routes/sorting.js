import { Router } from 'express';
import path from 'path';
import os from 'os';
import fs from 'fs';
import { getState, setState, pushUndo, popUndo, getConfig } from '../lib/state.js';
import { validateFilename, VALID_FILENAME } from '../lib/validate.js';
import { normalizeSubfolderRole } from '../lib/stages.js';
import { getOrder, setOrder } from '../lib/order.js';
import { movePhoto, moveSidecars, revertMoves } from '../lib/move.js';
import { uniqueDest } from '../lib/unique-dest.js';

export const sortingRoutes = Router();

// Mark a single image
sortingRoutes.post('/mark', (req, res) => {
  const { filename, status, source } = req.body;
  if (!filename || !validateFilename(filename)) {
    return res.status(400).json({ error: 'Invalid filename' });
  }

  const state = getState(source);
  const previousStatus = state[filename] || 'unmarked';

  pushUndo({
    action: 'mark',
    filenames: [filename],
    previousStatuses: { [filename]: previousStatus },
    newStatus: status,
    source,
  });

  if (status === 'unmarked') {
    delete state[filename];
  } else {
    state[filename] = status;
  }
  setState(source, state);
  res.json({ ok: true });
});

// Batch mark (for shift-ranges)
sortingRoutes.post('/mark-batch', (req, res) => {
  const { filenames, status, source } = req.body;
  if (!Array.isArray(filenames) || !filenames.every(validateFilename)) {
    return res.status(400).json({ error: 'Invalid filenames' });
  }

  const state = getState(source);
  const previousStatuses = {};
  for (const f of filenames) {
    previousStatuses[f] = state[f] || 'unmarked';
  }

  pushUndo({
    action: 'mark-batch',
    filenames,
    previousStatuses,
    newStatus: status,
    source,
  });

  for (const f of filenames) {
    if (status === 'unmarked') {
      delete state[f];
    } else {
      state[f] = status;
    }
  }
  setState(source, state);
  res.json({ ok: true });
});

// Sort to folders — move files off camera card.
//
// Layout (v1.3+): nested per-shoot under the configured library root.
//   <libraryRoot>/<shootName>/{unsorted,keeps,favorites,rejects}/
//
// If a shoot folder with the same name already exists, files merge into
// the existing piles. Filename collisions get a `-2`, `-3`, … suffix
// before the extension so nothing overwrites silently.
sortingRoutes.post('/sort', async (req, res) => {
  const { name, source } = req.body;
  if (!name || !source) {
    return res.status(400).json({ error: 'Name and source required' });
  }

  // Sanitize folder name: allow alphanumerics, space, underscore, dash.
  // Collapse runs of whitespace/dashes that creep in from copy-paste.
  const safeName = name
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/-{2,}/g, '-')
    .trim();
  if (!safeName) return res.status(400).json({ error: 'Invalid name' });

  const config = getConfig();
  const libraryRoot = config.libraryRoot || path.join(os.homedir(), 'Pictures', 'Shelf');

  const shootDir = path.join(libraryRoot, safeName);
  // Uppercase subfolder names (v1.4.2+). The forgiving normalizer accepts
  // any case + whitespace, so existing shoots with lowercase subfolders
  // continue to work; new shoots are created with uppercase for visual
  // distinction in Finder + consistency.
  const unsortedDir = path.join(shootDir, 'UNSORTED');
  const keepsDir = path.join(shootDir, 'KEEPS');
  const favoritesDir = path.join(shootDir, 'FAVORITES');
  const rejectsDir = path.join(shootDir, 'REJECTS');

  try {
    fs.mkdirSync(unsortedDir, { recursive: true });
    fs.mkdirSync(keepsDir, { recursive: true });
    fs.mkdirSync(favoritesDir, { recursive: true });
    fs.mkdirSync(rejectsDir, { recursive: true });
  } catch (e) {
    return res
      .status(500)
      .json({ error: `Cannot create shoot folders under ${libraryRoot}: ${e.message}` });
  }

  const state = getState(source);
  const sourcePath = path.resolve(source);

  let files;
  try {
    files = fs
      .readdirSync(sourcePath)
      .filter((f) => VALID_FILENAME.test(f))
      .sort();
  } catch {
    return res.status(400).json({ error: 'Cannot read source directory' });
  }

  // Optional Server-Sent Events stream: set ?stream=1 to receive
  // {processed, total} ticks as each file moves, then a final `event: done`
  // with the full result. Default (no query) preserves the synchronous
  // single-JSON response for back-compat.
  const useStream = req.query.stream === '1';
  if (useStream) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    // Tell intermediate proxies (and our own dev vite proxy) not to
    // buffer — without this, the client wouldn't see ticks until close.
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
  }

  const moved = { keep: 0, favorite: 0, reject: 0, unsorted: 0 };
  const errors = [];
  const renamed = []; // collisions: filenames that got -N suffix
  const total = files.length;
  let processed = 0;

  for (const filename of files) {
    const src = path.join(sourcePath, filename);
    if (!fs.existsSync(src)) {
      processed++;
      if (useStream) res.write(`data: ${JSON.stringify({ processed, total })}\n\n`);
      continue;
    }

    const status = state[filename] || 'unmarked';
    let destDir;
    if (status === 'favorite') destDir = favoritesDir;
    else if (status === 'keep') destDir = keepsDir;
    else if (status === 'reject') destDir = rejectsDir;
    else destDir = unsortedDir;

    const dest = uniqueDest(destDir, filename);
    const finalName = path.basename(dest);
    try {
      // Copy-then-delete for cross-volume safety
      fs.copyFileSync(src, dest);
      fs.unlinkSync(src);
      moveSidecars(sourcePath, filename, destDir, finalName);
      moved[status === 'unmarked' ? 'unsorted' : status]++;
      if (finalName !== filename) renamed.push(filename);
    } catch (e) {
      errors.push({ filename, error: e.message });
    }

    processed++;
    if (useStream) {
      res.write(`data: ${JSON.stringify({ processed, total })}\n\n`);
    }
  }

  // Clear state for this source
  setState(source, {});

  const result = {
    moved,
    shootDir,
    unsortedDir,
    keepsDir,
    favoritesDir,
    rejectsDir,
    renamed: renamed.length > 0 ? renamed : undefined,
    errors: errors.length > 0 ? errors : undefined,
  };

  if (useStream) {
    res.write(`event: done\ndata: ${JSON.stringify(result)}\n\n`);
    res.end();
  } else {
    res.json(result);
  }
});

// Pure helper: true when `sourcePath` is the keeps subfolder of a real
// shoot. "Real" = the parent contains at least one peer folder mapping
// to a different canonical role (favorites/rejects/unsorted/edited) via
// normalizeSubfolderRole. Avoids false-positive nesting when someone has
// a standalone "keep" folder. Exposed for tests.
export function looksLikeNestedKeeps(sourcePath) {
  const parent = path.dirname(sourcePath);
  const leafRole = normalizeSubfolderRole(path.basename(sourcePath));
  if (leafRole !== 'keeps' || !fs.existsSync(parent)) return false;
  try {
    for (const e of fs.readdirSync(parent, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const r = normalizeSubfolderRole(e.name);
      if (r && r !== 'keeps') return true;
    }
  } catch {
    return false;
  }
  return false;
}

// Pure helper: find the on-disk subfolder under `parent` whose name maps
// to `canonicalRole` via the forgiving matcher. Returns the full path
// (preserving the on-disk casing/whitespace) or null if no match. Lets
// us reuse "Favorites " (trailing space) or "favorite" instead of
// creating a duplicate canonical sibling. Exposed for tests.
export function findExistingSubfolder(parent, canonicalRole) {
  try {
    for (const e of fs.readdirSync(parent, { withFileTypes: true })) {
      if (e.isDirectory() && normalizeSubfolderRole(e.name) === canonicalRole) {
        return path.join(parent, e.name);
      }
    }
  } catch {
    /* none */
  }
  return null;
}

// uniqueDest lives in lib/unique-dest.js (shared with lib/move.js);
// re-exported here for existing callers and tests.
export { uniqueDest };

// Undo last action
sortingRoutes.post('/undo', (req, res) => {
  const entry = popUndo();
  if (!entry) {
    return res.json({ ok: false, message: 'Nothing to undo' });
  }

  // Drag-to-folder moves: put the files back, and restore the marks they
  // carried in the source folder.
  if (entry.action === 'move') {
    // Counts photos (not sidecars) that actually went back; a slot
    // reoccupied since the move is left alone rather than overwritten.
    const restored = revertMoves(entry.moves);
    const state = getState(entry.source);
    Object.assign(state, entry.previousStatuses);
    setState(entry.source, state);
    // Hand-placed photos go back to their spot, not just alphabetically.
    if (entry.previousOrder?.length) setOrder(entry.source, entry.previousOrder);
    return res.json({
      ok: true,
      restored,
      requested: entry.filenames.length,
      action: 'move',
    });
  }

  const state = getState(entry.source);
  for (const [filename, prevStatus] of Object.entries(entry.previousStatuses)) {
    if (prevStatus === 'unmarked') {
      delete state[filename];
    } else {
      state[filename] = prevStatus;
    }
  }
  setState(entry.source, state);

  res.json({
    ok: true,
    restored: Object.keys(entry.previousStatuses).length,
    action: entry.action,
  });
});

// Mark favorite in a review folder
sortingRoutes.post('/folder/:folder/mark', (req, res) => {
  const config = getConfig();
  const sortDir = config.libraryRoot || path.join(os.homedir(), 'Pictures', 'Shelf');
  const folderPath = path.join(sortDir, req.params.folder);

  if (!folderPath.startsWith(sortDir) || !fs.existsSync(folderPath)) {
    return res.status(404).send('Not found');
  }

  const stateFile = path.join(folderPath, '.favorites-state.json');
  let favState = {};
  if (fs.existsSync(stateFile)) {
    try {
      favState = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    } catch {
      /* ignore */
    }
  }

  const { filename, status } = req.body;
  if (!filename || !validateFilename(filename)) {
    return res.status(400).json({ error: 'Invalid filename' });
  }

  if (status === 'unmarked') {
    delete favState[filename];
  } else {
    favState[filename] = status;
  }

  // Atomic write
  const tmpFile = stateFile + '.tmp';
  fs.writeFileSync(tmpFile, JSON.stringify(favState, null, 2));
  fs.renameSync(tmpFile, stateFile);

  res.json({ ok: true });
});

// (v1.4.1 retired /api/promote-favorites and /api/folder-mark. They
// duplicated /api/sort-in-place semantics and added a parallel mark-state
// system in `.favorites-state.json` that did the same job as the per-source
// state file. Sort handles favorite-mark routing identically — no need
// for two paths.)

// Save favorites to subfolder
sortingRoutes.post('/folder/:folder/save-favorites', (req, res) => {
  const config = getConfig();
  const sortDir = config.libraryRoot || path.join(os.homedir(), 'Pictures', 'Shelf');
  const folderPath = path.join(sortDir, req.params.folder);

  if (!folderPath.startsWith(sortDir) || !fs.existsSync(folderPath)) {
    return res.status(404).send('Not found');
  }

  const stateFile = path.join(folderPath, '.favorites-state.json');
  let favState = {};
  if (fs.existsSync(stateFile)) {
    try {
      favState = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    } catch {
      /* ignore */
    }
  }

  const favDir = path.join(folderPath, 'Favorites');
  fs.mkdirSync(favDir, { recursive: true });

  let moved = 0;
  const errors = [];

  for (const [filename, status] of Object.entries(favState)) {
    if (status !== 'favorite') continue;
    const src = path.join(folderPath, filename);
    const dest = path.join(favDir, filename);
    try {
      if (fs.existsSync(src) && !fs.existsSync(dest)) {
        fs.copyFileSync(src, dest);
        fs.unlinkSync(src);
        moved++;
      }
    } catch (e) {
      errors.push({ filename, error: e.message });
    }
  }

  // Clear favorites state
  const tmpFile = stateFile + '.tmp';
  fs.writeFileSync(tmpFile, '{}');
  fs.renameSync(tmpFile, stateFile);

  res.json({ moved, errors: errors.length > 0 ? errors : undefined });
});

// GET /api/sibling-shoots?source=/path/to/current/folder
// Returns sibling folders that look like shoots (have an unsorted/ subfolder or match shoot pattern),
// plus the parent dir itself as context. Used by the Move-to-Shoot modal.
sortingRoutes.get('/sibling-shoots', (req, res) => {
  const source = req.query.source;
  if (!source) return res.status(400).json({ error: 'source required' });

  const sourcePath = path.resolve(source);
  if (!fs.existsSync(sourcePath)) return res.status(404).json({ error: 'Not found' });

  // Walk up to the parent. If current source is ".../YYYY-MM - Shoot/keeps", climb to the
  // photography root (grandparent) so we list peer shoots. Also track the current shoot root
  // so it is excluded from siblings.
  let parent = path.dirname(sourcePath);
  let shootRoot = sourcePath;
  const base = path.basename(sourcePath);
  // normalizeSubfolderRole forgives whitespace + case + singular/plural,
  // so trailing-space "Favorites " counts as a known sub-folder.
  if (normalizeSubfolderRole(base) !== null) {
    shootRoot = parent;
    parent = path.dirname(parent);
  }

  let entries;
  try {
    entries = fs.readdirSync(parent, { withFileTypes: true });
  } catch {
    return res.status(500).json({ error: 'Cannot read parent directory' });
  }

  const siblings = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
    const p = path.join(parent, entry.name);
    if (p === sourcePath || p === shootRoot) continue; // skip self + current shoot root
    siblings.push({ name: entry.name, path: p });
  }

  res.json({ parent, shootRoot, siblings });
});

// POST /api/move-to-shoot
// Body: { source: "/path/to/source", filenames: [...], dest: { existingPath?: string, newShootName?: string } }
// Moves the selected filenames from source into <dest>/unsorted/, creating folders as needed.
// When newShootName is provided, creates <parent>/<newShootName>/unsorted/ (parent is the source's grandparent if source is a sub-folder, else the source's parent).
sortingRoutes.post('/move-to-shoot', async (req, res) => {
  const { source, filenames, dest } = req.body || {};
  if (!source || !Array.isArray(filenames) || filenames.length === 0 || !dest) {
    return res.status(400).json({ error: 'source, filenames, and dest required' });
  }
  if (!filenames.every(validateFilename)) {
    return res.status(400).json({ error: 'Invalid filename in list' });
  }

  const sourcePath = path.resolve(source);
  if (!fs.existsSync(sourcePath) || !fs.statSync(sourcePath).isDirectory()) {
    return res.status(404).json({ error: 'Source not found' });
  }

  // Resolve the destination folder
  let destFolder;
  if (dest.existingPath) {
    destFolder = path.resolve(dest.existingPath);
    if (!fs.existsSync(destFolder) || !fs.statSync(destFolder).isDirectory()) {
      return res.status(404).json({ error: 'Destination folder not found' });
    }
  } else if (dest.newShootName) {
    const safeName = String(dest.newShootName)
      .replace(/[^a-zA-Z0-9 _-]/g, '')
      .trim();
    if (!safeName) return res.status(400).json({ error: 'Invalid new shoot name' });

    // Parent for new shoot: if source is inside a sub-folder (keeps/unsorted/etc), use the grandparent
    let parent = path.dirname(sourcePath);
    const base = path.basename(sourcePath);
    if (normalizeSubfolderRole(base) !== null) {
      parent = path.dirname(parent);
    }
    destFolder = path.join(parent, safeName);
    fs.mkdirSync(destFolder, { recursive: true });
  } else {
    return res.status(400).json({ error: 'dest must have existingPath or newShootName' });
  }

  // Final target — reuse any existing on-disk variant of the unsorted
  // role (matches "unsorted", "Unsorted", "UNSORTED", "unmarked", etc.
  // via the forgiving normalizer). When the destination is brand-new,
  // create with v1.4.2's canonical UNSORTED uppercase.
  const existingUnsorted = findExistingSubfolder(destFolder, 'unsorted');
  const unsortedDir = existingUnsorted || path.join(destFolder, 'UNSORTED');
  if (!existingUnsorted) fs.mkdirSync(unsortedDir, { recursive: true });

  // Move files
  const state = getState(sourcePath);
  let moved = 0;
  const errors = [];
  for (const filename of filenames) {
    const src = path.join(sourcePath, filename);
    const tgt = path.join(unsortedDir, filename);
    try {
      if (!fs.existsSync(src)) {
        errors.push({ filename, error: 'source file missing' });
        continue;
      }
      if (fs.existsSync(tgt)) {
        errors.push({ filename, error: 'destination already has a file with this name' });
        continue;
      }
      fs.copyFileSync(src, tgt);
      fs.unlinkSync(src);
      moveSidecars(sourcePath, filename, unsortedDir);
      // Clear any marking state for this file in the source
      if (state[filename] !== undefined) {
        delete state[filename];
      }
      moved++;
    } catch (e) {
      errors.push({ filename, error: e.message });
    }
  }
  setState(sourcePath, state);

  res.json({ moved, destFolder, unsortedDir, errors: errors.length > 0 ? errors : [] });
});

// POST /api/order
// Body: { source, order: [filenames] }
// Saves the drag-to-reorder arrangement for one folder.
sortingRoutes.post('/order', (req, res) => {
  const { source, order } = req.body || {};
  if (!source || !Array.isArray(order) || !order.every(validateFilename)) {
    return res.status(400).json({ error: 'source and a list of filenames required' });
  }
  setOrder(path.resolve(source), order);
  res.json({ ok: true });
});

// POST /api/move-to-folder
// Body: { source, filenames: [...], role: 'keeps'|'favorites'|'rejects'|'unsorted'|'edited' }
// Drag-to-folder: moves photos from one of a shoot's folders into a
// sibling folder of the same shoot. Unlike sort-in-place this ignores
// marks entirely; the drop IS the decision. Marks the files carried are
// cleared (they meant "move me", and now they've moved) but kept in the
// undo entry so ⌘Z puts everything back exactly.
sortingRoutes.post('/move-to-folder', (req, res) => {
  const { source, filenames, role } = req.body || {};
  if (!source || !Array.isArray(filenames) || filenames.length === 0) {
    return res.status(400).json({ error: 'source and filenames required' });
  }
  if (!filenames.every(validateFilename)) {
    return res.status(400).json({ error: 'Invalid filename in list' });
  }
  const canonical = normalizeSubfolderRole(String(role || ''));
  if (!canonical) return res.status(400).json({ error: 'Unknown folder role' });

  const sourcePath = path.resolve(source);
  if (!fs.existsSync(sourcePath) || !fs.statSync(sourcePath).isDirectory()) {
    return res.status(404).json({ error: 'Source not found' });
  }
  // Only between sibling folders of one shoot, so a drop can never send
  // files somewhere the user didn't see on screen.
  if (normalizeSubfolderRole(path.basename(sourcePath)) === null) {
    return res.status(400).json({ error: 'Source is not a shoot folder' });
  }
  const shootRoot = path.dirname(sourcePath);
  const targetDir =
    findExistingSubfolder(shootRoot, canonical) || path.join(shootRoot, canonical.toUpperCase());
  if (path.resolve(targetDir) === sourcePath) {
    return res.json({ moved: 0, targetDir, errors: [] });
  }
  fs.mkdirSync(targetDir, { recursive: true });

  const state = getState(sourcePath);
  const order = getOrder(sourcePath);
  const movedNames = [];
  const moves = [];
  const previousStatuses = {};
  const renamed = [];
  const errors = [];

  for (const filename of filenames) {
    try {
      const result = movePhoto(sourcePath, filename, targetDir);
      moves.push(...result.moves);
      movedNames.push(filename);
      if (result.finalName !== filename) renamed.push(filename);
      if (state[filename] !== undefined) {
        previousStatuses[filename] = state[filename];
        delete state[filename];
      }
    } catch (e) {
      errors.push({ filename, error: e.message });
    }
  }

  if (movedNames.length > 0) {
    setState(sourcePath, state);
    if (order.length) {
      const gone = new Set(movedNames);
      setOrder(
        sourcePath,
        order.filter((f) => !gone.has(f)),
      );
    }
    pushUndo({
      action: 'move',
      source: sourcePath,
      filenames: movedNames,
      previousStatuses,
      previousOrder: order,
      moves,
    });
  }

  res.json({ moved: movedNames.length, targetDir, renamed, errors });
});

// GET /api/shoot-context?source=/path
// Detects whether the source is inside an existing shoot (its parent folder
// has standard sibling sub-folders like keeps/, rejects/, unsorted/, Favorites/).
// If yes, returns the parent shoot's path + existing sibling folders —
// used by the client to offer "sort in place" instead of creating a new bundle.
sortingRoutes.get('/shoot-context', (req, res) => {
  const source = req.query.source;
  if (!source) return res.status(400).json({ error: 'source required' });
  const sourcePath = path.resolve(source);
  if (!fs.existsSync(sourcePath)) return res.status(404).json({ error: 'Not found' });

  const baseName = path.basename(sourcePath);
  const baseRole = normalizeSubfolderRole(baseName);

  // Figure out the shoot root: either sourcePath itself (if sourcePath IS a
  // shoot root containing recognized sub-folders), or its parent (if
  // sourcePath is a known sub-folder of a shoot — match is forgiving on
  // whitespace, case, singular/plural).
  let shootRoot;
  let currentSub = baseRole; // canonical role, or null if at shoot root
  if (baseRole !== null) {
    shootRoot = path.dirname(sourcePath);
  } else {
    // Check if sourcePath itself is a shoot (has any recognized children)
    try {
      const children = fs.readdirSync(sourcePath, { withFileTypes: true });
      const hasShootSubs = children.some(
        (c) => c.isDirectory() && normalizeSubfolderRole(c.name) !== null,
      );
      if (hasShootSubs) {
        shootRoot = sourcePath;
        currentSub = null; // at the shoot root itself, not in a specific sub
      } else {
        return res.json({ insideShoot: false });
      }
    } catch {
      return res.json({ insideShoot: false });
    }
  }
  // Confirm parent has at least one other sort-sibling
  let entries;
  try {
    entries = fs.readdirSync(shootRoot, { withFileTypes: true });
  } catch {
    return res.json({ insideShoot: false });
  }

  const siblings = {};
  function countImages(dirPath) {
    try {
      return fs.readdirSync(dirPath).filter((f) => VALID_FILENAME.test(f)).length;
    } catch {
      return 0;
    }
  }
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    const role = normalizeSubfolderRole(e.name);
    if (role) {
      const p = path.join(shootRoot, e.name);
      siblings[role] = { path: p, count: countImages(p) };
    }
  }

  // Any recognized sub-folder means this is a shoot.
  if (Object.keys(siblings).length === 0) {
    return res.json({ insideShoot: false });
  }

  res.json({
    insideShoot: true,
    shootRoot,
    shootName: path.basename(shootRoot),
    currentSub,
    siblings, // { keeps: {path, count}, rejects: {path, count}, ... }
  });
});

// POST /api/sort-in-place
// Body: { source, targetShoot? }
// Uses the marking state on `source` to move files into a shoot's
// keeps/, rejects/, Favorites/, unsorted/ sibling folders.
//
// Two modes:
//   - Default: source itself is a shoot sub-folder OR the shoot root;
//     the route walks up to find the shoot root and routes marks into
//     its existing siblings. (Pre-1.3.5 behavior.)
//   - Merge mode (`targetShoot` set): caller supplies an absolute path
//     to an EXISTING shoot under libraryRoot. Source can be ANY folder
//     (typically a camera card outside libraryRoot). Marks route into
//     the target shoot's subfolders. This powers the multi-camera
//     workflow — two cameras culled separately, merged into one shoot
//     with mark routing preserved.
//
// Existing folder-name casing is preserved; missing folders are created
// with canonical casing (Favorites uppercase, others lowercase).
// Filename collisions get -2/-3/... suffixes via uniqueDest.
sortingRoutes.post('/sort-in-place', (req, res) => {
  const { source, targetShoot } = req.body || {};
  if (!source) return res.status(400).json({ error: 'source required' });
  const sourcePath = path.resolve(source);
  if (!fs.existsSync(sourcePath) || !fs.statSync(sourcePath).isDirectory()) {
    return res.status(404).json({ error: 'Source not found' });
  }

  let shootRoot;

  if (targetShoot) {
    // Merge mode — caller picked an explicit destination shoot. The
    // target must exist AND must be inside libraryRoot to prevent
    // path-traversal (same containment check used by /api/folder-mark
    // and /api/promote-favorites in v1.3.2).
    const targetPath = path.resolve(targetShoot);
    if (!fs.existsSync(targetPath) || !fs.statSync(targetPath).isDirectory()) {
      return res.status(404).json({ error: 'Target shoot not found' });
    }
    const cfg = getConfig();
    const libraryRoot = path.resolve(
      cfg.libraryRoot || path.join(os.homedir(), 'Pictures', 'Shelf'),
    );
    if (!targetPath.startsWith(libraryRoot)) {
      return res
        .status(403)
        .json({ error: 'Target shoot must be inside the configured library root' });
    }
    shootRoot = targetPath;
  } else {
    const baseName = path.basename(sourcePath);

    // Source may be either a shoot sub-folder, or the shoot root itself.
    // Forgiving matching via normalizeSubfolderRole means "Favorites "
    // (trailing space) or "Keep" (singular) still resolve correctly.
    if (normalizeSubfolderRole(baseName) !== null) {
      shootRoot = path.dirname(sourcePath);
    } else {
      // Is sourcePath itself a shoot root? (has any recognized child folders)
      try {
        const children = fs.readdirSync(sourcePath, { withFileTypes: true });
        const hasShootSubs = children.some(
          (c) => c.isDirectory() && normalizeSubfolderRole(c.name) !== null,
        );
        if (hasShootSubs) {
          shootRoot = sourcePath;
        } else {
          return res.status(400).json({ error: 'Source is not a shoot sub-folder or shoot root' });
        }
      } catch {
        return res.status(400).json({ error: 'Cannot read source' });
      }
    }
  }

  // Find or create the sub-folder for a given canonical role. Reuses any
  // existing on-disk variant (keeps "Favorites " unchanged on disk) so we
  // don't scatter files across canonical + non-canonical duplicates.
  function findOrMakeSub(canonicalRole, preferredCase) {
    const entries = fs.readdirSync(shootRoot, { withFileTypes: true });
    for (const e of entries) {
      if (e.isDirectory() && normalizeSubfolderRole(e.name) === canonicalRole) {
        return path.join(shootRoot, e.name);
      }
    }
    const p = path.join(shootRoot, preferredCase);
    fs.mkdirSync(p, { recursive: true });
    return p;
  }

  const targets = {
    keep: findOrMakeSub('keeps', 'KEEPS'),
    favorite: findOrMakeSub('favorites', 'FAVORITES'),
    reject: findOrMakeSub('rejects', 'REJECTS'),
    unsorted: findOrMakeSub('unsorted', 'UNSORTED'),
  };

  const state = getState(sourcePath);
  let files;
  try {
    files = fs
      .readdirSync(sourcePath)
      .filter((f) => VALID_FILENAME.test(f))
      .sort();
  } catch {
    return res.status(500).json({ error: 'Cannot read source' });
  }

  const moved = { keep: 0, favorite: 0, reject: 0, unsorted: 0 };
  const errors = [];

  for (const filename of files) {
    const src = path.join(sourcePath, filename);
    if (!fs.existsSync(src)) continue;

    const status = state[filename] || 'unmarked';

    // If unmarked, skip UNLESS the source itself is not the unsorted folder
    // (e.g., sort-in-place from keeps/ — an unmarked file there stays).
    // If we're currently in the unsorted folder, unmarked files stay too.
    // So: only MOVE files with a non-unmarked status. Unmarked stays put.
    if (status === 'unmarked') continue;

    // If target is the same folder we're in, that's a no-op
    const targetKey =
      status === 'keep'
        ? 'keep'
        : status === 'favorite'
          ? 'favorite'
          : status === 'reject'
            ? 'reject'
            : 'unsorted';
    const targetDir = targets[targetKey];
    if (path.resolve(targetDir) === sourcePath) continue;

    // For merge mode, prefer uniqueDest so two cameras' identically-named
    // files coexist (IMG_1234.CR3 → IMG_1234.CR3 + IMG_1234-2.CR3). For
    // legacy in-place mode (no targetShoot), keep the strict pre-1.3.5
    // behavior of erroring on collision so users notice when something
    // unusual happened inside their own shoot.
    const dest = targetShoot ? uniqueDest(targetDir, filename) : path.join(targetDir, filename);
    try {
      if (!targetShoot && fs.existsSync(dest)) {
        errors.push({ filename, error: 'destination already has a file with this name' });
        continue;
      }
      fs.copyFileSync(src, dest);
      fs.unlinkSync(src);
      moveSidecars(sourcePath, filename, targetDir, path.basename(dest));
      delete state[filename];
      moved[targetKey]++;
    } catch (e) {
      errors.push({ filename, error: e.message });
    }
  }

  setState(sourcePath, state);
  res.json({
    moved,
    shootRoot,
    shootName: path.basename(shootRoot),
    errors: errors.length > 0 ? errors : [],
  });
});

// GET /api/list-folder-files?path=/path
// Returns absolute filesystem paths of all image files in a folder.
// Used by the client to pass paths to Electron's trash IPC for "Empty Rejects".
// Scoped: path must be a known shoot sub-folder (keeps/rejects/unsorted/favorites/edited)
// whose parent also contains at least one other shoot sub-folder. This prevents
// arbitrary-directory enumeration while still working for every real shoot layout.
sortingRoutes.get('/list-folder-files', (req, res) => {
  const folder = req.query.path;
  if (!folder) return res.status(400).json({ error: 'path required' });
  const resolved = path.resolve(folder);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    return res.status(404).json({ error: 'Not found' });
  }

  const baseName = path.basename(resolved);
  const baseRole = normalizeSubfolderRole(baseName);
  if (baseRole === null) {
    return res.status(403).json({ error: 'Path is not a recognized shoot sub-folder' });
  }
  // Require at least one sibling that maps to a different canonical role
  // (using the forgiving matcher, so "Favorites " counts).
  const parent = path.dirname(resolved);
  let hasSibling = false;
  try {
    for (const e of fs.readdirSync(parent, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const role = normalizeSubfolderRole(e.name);
      if (role && role !== baseRole) {
        hasSibling = true;
        break;
      }
    }
  } catch {
    /* fall through to reject */
  }
  if (!hasSibling) {
    return res.status(403).json({ error: 'Folder has no shoot siblings' });
  }

  try {
    const files = fs
      .readdirSync(resolved)
      .filter((f) => VALID_FILENAME.test(f))
      .map((f) => path.join(resolved, f));
    res.json({ files });
  } catch {
    res.json({ files: [] });
  }
});
