import { Router } from 'express';
import path from 'path';
import fs from 'fs';
import { getConfig, setConfig } from '../lib/state.js';
import { detectCameraDrives } from '../lib/drives.js';
import { pickFolder, openFolderInLightroom } from '../lib/platform.js';
import { listDirectory } from '../lib/listing.js';

export const configRoutes = Router();

// Get current config
configRoutes.get('/config', (_req, res) => {
  res.json(getConfig());
});

// Update config
configRoutes.put('/config', (req, res) => {
  const current = getConfig();
  const updates = req.body;

  // Only allow known config keys
  const allowed = [
    'libraryRoot',
    'namingScheme',
    'thumbSize',
    'defaultSource',
    'recentShoots',
    'hintStripVisible',
    'windowBounds',
    'theme',
  ];
  for (const key of Object.keys(updates)) {
    if (allowed.includes(key)) {
      current[key] = updates[key];
    }
  }

  setConfig(current);
  res.json(current);
});

// Push a path onto the recent shoots list (dedup, cap at 10)
configRoutes.post('/recent-shoots/push', (req, res) => {
  const { path: p } = req.body;
  if (!p || typeof p !== 'string') {
    return res.status(400).json({ error: 'path required' });
  }
  const current = getConfig();
  const list = Array.isArray(current.recentShoots) ? current.recentShoots : [];
  const deduped = [p, ...list.filter((x) => x !== p)].slice(0, 10);
  current.recentShoots = deduped;
  setConfig(current);
  res.json({ recentShoots: deduped });
});

// Detect connected camera drives
configRoutes.get('/drives', async (_req, res) => {
  try {
    const drives = await detectCameraDrives();
    res.json(drives);
  } catch (e) {
    res.status(500).json({ error: 'Drive detection failed: ' + e.message });
  }
});

// Native OS folder picker
configRoutes.post('/pick-folder', async (_req, res) => {
  try {
    const folderPath = await pickFolder();
    if (folderPath) {
      res.json({ path: folderPath });
    } else {
      res.json({ path: null, cancelled: true });
    }
  } catch (e) {
    res.status(500).json({ error: 'Folder picker failed: ' + e.message });
  }
});

// Scan a directory for shoots and image folders. Recognized layouts and
// the camera-card fallback live in lib/listing.js so they can be unit-tested.
configRoutes.get('/list-dir', (req, res) => {
  const dir = req.query.path;
  if (!dir) return res.status(400).json({ error: 'path required' });

  const resolved = path.resolve(dir);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    return res.status(404).json({ error: 'Directory not found' });
  }

  res.json(listDirectory(resolved));
});

// Open favorites folder in Lightroom
configRoutes.post('/open-in-lightroom', async (req, res) => {
  const { source } = req.body;
  if (!source) {
    return res.status(400).json({ error: 'source is required' });
  }

  const resolved = path.resolve(source);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    return res.status(404).json({ error: 'Folder not found' });
  }

  try {
    const opened = await openFolderInLightroom(resolved);
    res.json({ ok: true, opened });
  } catch (e) {
    res.status(500).json({ error: 'Failed to open Lightroom: ' + e.message });
  }
});
