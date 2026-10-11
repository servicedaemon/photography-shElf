import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { listDirectory } from '../lib/listing.js';

// Mirror the helper from image-discovery.test.js — empty files are enough,
// only the filename extensions are inspected.
function writeImages(dir, names) {
  fs.mkdirSync(dir, { recursive: true });
  for (const name of names) {
    fs.writeFileSync(path.join(dir, name), '');
  }
}

// ─── empty dir ─────────────────────────────────────────────────────────

test('listDirectory: empty directory → zero counts, no shoots, no otherFolders', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-list-empty-'));
  try {
    const result = listDirectory(dir);
    assert.equal(result.path, dir);
    assert.equal(result.rootImageCount, 0);
    assert.deepEqual(result.shoots, []);
    assert.deepEqual(result.otherFolders, []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ─── root-level loose images ───────────────────────────────────────────

test('listDirectory: loose images at root → counted in rootImageCount, not shoots', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-list-loose-'));
  try {
    writeImages(dir, ['IMG_001.JPG', 'IMG_002.CR3', 'IMG_003.dng', 'notes.txt']);
    const result = listDirectory(dir);
    assert.equal(result.rootImageCount, 3);
    assert.deepEqual(result.shoots, []);
    assert.deepEqual(result.otherFolders, []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ─── inline shoot layout (the common case) ─────────────────────────────

test('listDirectory: shoot folder with keeps/rejects/unsorted → recognized as shoot', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-list-shoot-'));
  try {
    const shoot = path.join(dir, '2026-03 - Rooftop Portraits');
    writeImages(path.join(shoot, 'unsorted'), ['a.CR3', 'b.CR3', 'c.CR3']);
    writeImages(path.join(shoot, 'keeps'), ['a.CR3']);
    writeImages(path.join(shoot, 'rejects'), ['b.CR3']);

    const result = listDirectory(dir);
    assert.equal(result.shoots.length, 1);
    const s = result.shoots[0];
    assert.equal(s.name, '2026-03 - Rooftop Portraits');
    assert.equal(s.path, shoot);
    assert.equal(s.folders.unsorted.count, 3);
    assert.equal(s.folders.keeps.count, 1);
    assert.equal(s.folders.rejects.count, 1);
    assert.equal(s.rootCount, 0);
    assert.deepEqual(result.otherFolders, []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ─── THE REGRESSION TEST — camera card DCIM layout ─────────────────────
// Pre-v1.5.1, pointing the picker at /Volumes/Card/ with DCIM/100EOS5D/
// inside returned an empty listing. The fallback walks 2 levels deeper
// via findImageFolders to surface DCIM/100EOS5D as an otherFolder.

test('listDirectory: camera card DCIM layout → surfaced as otherFolder (v1.5.1 regression)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-list-dcim-'));
  try {
    writeImages(path.join(dir, 'DCIM', '100EOS5D'), [
      'IMG_0001.CR3',
      'IMG_0002.CR3',
      'IMG_0003.CR3',
    ]);

    const result = listDirectory(dir);
    assert.equal(result.shoots.length, 0);
    assert.equal(result.otherFolders.length, 1);
    assert.equal(result.otherFolders[0].name, 'DCIM/100EOS5D');
    assert.equal(result.otherFolders[0].path, path.join(dir, 'DCIM', '100EOS5D'));
    assert.equal(result.otherFolders[0].imageCount, 3);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ─── nested non-DCIM image folder ──────────────────────────────────────

test('listDirectory: nested non-DCIM image folder surfaced via fallback walk', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-list-nested-'));
  try {
    // User's hand-organized archive — archive/ has no images directly,
    // but archive/vietnam/ does. Same fallback path as DCIM/100EOS5D.
    writeImages(path.join(dir, 'archive', 'vietnam'), ['IMG_001.JPG', 'IMG_002.JPG']);

    const result = listDirectory(dir);
    assert.equal(result.otherFolders.length, 1);
    assert.equal(result.otherFolders[0].name, 'archive/vietnam');
    assert.equal(result.otherFolders[0].imageCount, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ─── mixed: shoot + DCIM card as siblings ──────────────────────────────

test('listDirectory: shoot folder and DCIM camera card as siblings', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-list-mixed-'));
  try {
    const shoot = path.join(dir, '2026-03 - Aurora');
    writeImages(path.join(shoot, 'unsorted'), ['a.CR3']);
    writeImages(path.join(shoot, 'keeps'), ['b.CR3', 'c.CR3']);
    writeImages(path.join(dir, 'DCIM', '100EOS5D'), ['IMG_001.CR3', 'IMG_002.CR3']);

    const result = listDirectory(dir);
    assert.equal(result.shoots.length, 1);
    assert.equal(result.shoots[0].name, '2026-03 - Aurora');
    assert.equal(result.shoots[0].folders.unsorted.count, 1);
    assert.equal(result.shoots[0].folders.keeps.count, 2);

    assert.equal(result.otherFolders.length, 1);
    assert.equal(result.otherFolders[0].name, 'DCIM/100EOS5D');
    assert.equal(result.otherFolders[0].imageCount, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ─── additional coverage ───────────────────────────────────────────────

test('listDirectory: plain folder containing images directly → otherFolder', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-list-plain-'));
  try {
    writeImages(path.join(dir, 'random-archive'), ['a.JPG', 'b.JPG']);

    const result = listDirectory(dir);
    assert.equal(result.otherFolders.length, 1);
    assert.equal(result.otherFolders[0].name, 'random-archive');
    assert.equal(result.otherFolders[0].imageCount, 2);
    assert.equal(result.otherFolders[0].path, path.join(dir, 'random-archive'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('listDirectory: flat "Keeps - MM-YYYY - Name" siblings grouped as one shoot', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-list-sort-'));
  try {
    writeImages(path.join(dir, 'Keeps - 04-2026 - Aurora'), ['a.JPG', 'b.JPG']);
    writeImages(path.join(dir, 'Rejects - 04-2026 - Aurora'), ['c.JPG']);

    const result = listDirectory(dir);
    assert.equal(result.shoots.length, 1);
    const s = result.shoots[0];
    assert.equal(s.name, 'Aurora');
    assert.equal(s.date, '04-2026');
    assert.equal(s.path, null);
    assert.equal(s.folders.keeps.count, 2);
    assert.equal(s.folders.rejects.count, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('listDirectory: hidden subdirectories skipped entirely', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-list-hidden-'));
  try {
    writeImages(path.join(dir, '.hidden'), ['a.JPG']);
    writeImages(path.join(dir, 'visible'), ['b.JPG']);

    const result = listDirectory(dir);
    assert.equal(result.otherFolders.length, 1);
    assert.equal(result.otherFolders[0].name, 'visible');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
