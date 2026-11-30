import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { movePhoto, moveSidecars, revertMoves, sidecarsFor } from '../lib/move.js';

function shoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-move-'));
  const keeps = path.join(root, 'KEEPS');
  const favs = path.join(root, 'FAVORITES');
  fs.mkdirSync(keeps);
  fs.mkdirSync(favs);
  return { root, keeps, favs };
}

test('movePhoto: moves the image and its Adobe + darktable sidecars', () => {
  const { keeps, favs } = shoot();
  for (const f of ['DSC_1.NEF', 'DSC_1.xmp', 'DSC_1.NEF.xmp', 'DSC_10.NEF']) {
    fs.writeFileSync(path.join(favs, f), f);
  }
  const r = movePhoto(favs, 'DSC_1.NEF', keeps);
  assert.equal(r.finalName, 'DSC_1.NEF');
  assert.deepEqual(fs.readdirSync(keeps).sort(), ['DSC_1.NEF', 'DSC_1.NEF.xmp', 'DSC_1.xmp']);
  // DSC_10 shares a prefix but is a different photo — must stay put.
  assert.deepEqual(fs.readdirSync(favs), ['DSC_10.NEF']);
});

test('movePhoto: collision gets a -2 suffix and sidecars follow the new name', () => {
  const { keeps, favs } = shoot();
  fs.writeFileSync(path.join(keeps, 'DSC_1.NEF'), 'other camera');
  fs.writeFileSync(path.join(favs, 'DSC_1.NEF'), 'mine');
  fs.writeFileSync(path.join(favs, 'DSC_1.xmp'), 'edits');
  const r = movePhoto(favs, 'DSC_1.NEF', keeps);
  assert.equal(r.finalName, 'DSC_1-2.NEF');
  assert.equal(fs.readFileSync(path.join(keeps, 'DSC_1.NEF'), 'utf8'), 'other camera');
  assert.equal(fs.readFileSync(path.join(keeps, 'DSC_1-2.NEF'), 'utf8'), 'mine');
  assert.equal(fs.readFileSync(path.join(keeps, 'DSC_1-2.xmp'), 'utf8'), 'edits');
});

test('movePhoto: missing source throws', () => {
  const { keeps, favs } = shoot();
  assert.throws(() => movePhoto(favs, 'NOPE.NEF', keeps), /missing/);
});

test('revertMoves: puts image + sidecars back', () => {
  const { keeps, favs } = shoot();
  fs.writeFileSync(path.join(favs, 'DSC_1.NEF'), 'x');
  fs.writeFileSync(path.join(favs, 'DSC_1.xmp'), 'y');
  const { moves } = movePhoto(favs, 'DSC_1.NEF', keeps);
  revertMoves(moves);
  assert.deepEqual(fs.readdirSync(favs).sort(), ['DSC_1.NEF', 'DSC_1.xmp']);
  assert.deepEqual(fs.readdirSync(keeps), []);
});

test('revertMoves: never overwrites a file that reappeared at the origin', () => {
  const { keeps, favs } = shoot();
  fs.writeFileSync(path.join(favs, 'DSC_1.NEF'), 'moved');
  const { moves } = movePhoto(favs, 'DSC_1.NEF', keeps);
  fs.writeFileSync(path.join(favs, 'DSC_1.NEF'), 'new arrival');
  revertMoves(moves);
  assert.equal(fs.readFileSync(path.join(favs, 'DSC_1.NEF'), 'utf8'), 'new arrival');
  assert.equal(fs.readFileSync(path.join(keeps, 'DSC_1.NEF'), 'utf8'), 'moved');
});

test('sidecarsFor: case-insensitive match', () => {
  const { favs } = shoot();
  fs.writeFileSync(path.join(favs, 'DSC_1.XMP'), '');
  assert.deepEqual(sidecarsFor(favs, 'DSC_1.NEF'), ['DSC_1.XMP']);
});

test('sidecarsFor: RAW+JPG pair — the shared DSC_1.xmp stays with the file left behind', () => {
  const { favs } = shoot();
  for (const f of ['DSC_1.NEF', 'DSC_1.JPG', 'DSC_1.xmp', 'DSC_1.JPG.xmp']) {
    fs.writeFileSync(path.join(favs, f), '');
  }
  assert.deepEqual(sidecarsFor(favs, 'DSC_1.JPG'), ['DSC_1.JPG.xmp']);
});

test('revertMoves: counts photos only, and only those that went back', () => {
  const { keeps, favs } = shoot();
  for (const f of ['A.NEF', 'A.xmp', 'B.NEF']) fs.writeFileSync(path.join(favs, f), f);
  const moves = [
    ...movePhoto(favs, 'A.NEF', keeps).moves,
    ...movePhoto(favs, 'B.NEF', keeps).moves,
  ];
  fs.writeFileSync(path.join(favs, 'B.NEF'), 'new arrival');
  assert.equal(revertMoves(moves), 1);
});

// ─── moveSidecars (Sort paths) ──────────────────────────────────────────
// Sort copies each photo and deletes the original itself, then calls
// moveSidecars. Before 1.6.1 Sort left every sidecar behind.

function sortStyleMove(fromDir, filename, toDir, finalName = filename) {
  fs.copyFileSync(path.join(fromDir, filename), path.join(toDir, finalName));
  fs.unlinkSync(path.join(fromDir, filename));
  return moveSidecars(fromDir, filename, toDir, finalName);
}

test('moveSidecars: a sorted raw takes its Adobe and darktable sidecars', () => {
  const { keeps, favs } = shoot();
  for (const f of ['P1.ORF', 'P1.xmp', 'P1.ORF.xmp']) fs.writeFileSync(path.join(favs, f), f);
  const moves = sortStyleMove(favs, 'P1.ORF', keeps);
  assert.equal(moves.length, 2);
  assert.deepEqual(fs.readdirSync(keeps).sort(), ['P1.ORF', 'P1.ORF.xmp', 'P1.xmp']);
  assert.deepEqual(fs.readdirSync(favs), []);
});

test('moveSidecars: RAW+JPG sorted in name order, the shared sidecar follows the raw', () => {
  const { keeps, favs } = shoot();
  for (const f of ['DSC_1.JPG', 'DSC_1.NEF', 'DSC_1.xmp']) fs.writeFileSync(path.join(favs, f), f);
  sortStyleMove(favs, 'DSC_1.JPG', keeps); // the NEF is still there: sidecar stays
  assert.ok(fs.existsSync(path.join(favs, 'DSC_1.xmp')));
  sortStyleMove(favs, 'DSC_1.NEF', keeps); // last of the pair: sidecar goes along
  assert.deepEqual(fs.readdirSync(keeps).sort(), ['DSC_1.JPG', 'DSC_1.NEF', 'DSC_1.xmp']);
});

test('moveSidecars: Canon and Sony pairs, where the raw sorts first, still give the sidecar to the raw', () => {
  for (const raw of ['IMG_1.CR3', 'DSC_1.ARW']) {
    const { root, keeps } = shoot();
    const rejects = path.join(root, 'REJECTS');
    const card = path.join(root, 'card');
    fs.mkdirSync(rejects);
    fs.mkdirSync(card);
    const stem = raw.split('.')[0];
    const jpg = `${stem}.JPG`;
    for (const f of [raw, jpg, `${stem}.xmp`]) fs.writeFileSync(path.join(card, f), f);
    // Name order, as Sort walks it: the raw (kept) before the JPEG (rejected).
    sortStyleMove(card, raw, keeps);
    sortStyleMove(card, jpg, rejects);
    assert.deepEqual(fs.readdirSync(keeps).sort(), [raw, `${stem}.xmp`].sort(), raw);
    assert.deepEqual(fs.readdirSync(rejects), [jpg], raw);
  }
});

test('movePhoto: dragging the raw alone takes the shared sidecar from its JPEG', () => {
  const { keeps, favs } = shoot();
  for (const f of ['DSC_1.NEF', 'DSC_1.JPG', 'DSC_1.xmp']) fs.writeFileSync(path.join(favs, f), f);
  movePhoto(favs, 'DSC_1.NEF', keeps);
  assert.deepEqual(fs.readdirSync(keeps).sort(), ['DSC_1.NEF', 'DSC_1.xmp']);
  assert.deepEqual(fs.readdirSync(favs), ['DSC_1.JPG']);
});

test('sidecarsFor: two raws with one stem leave the shared sidecar to the last one', () => {
  const { favs } = shoot();
  for (const f of ['DSC_1.NEF', 'DSC_1.DNG', 'DSC_1.xmp']) fs.writeFileSync(path.join(favs, f), '');
  assert.deepEqual(sidecarsFor(favs, 'DSC_1.NEF'), []);
  fs.unlinkSync(path.join(favs, 'DSC_1.DNG'));
  assert.deepEqual(sidecarsFor(favs, 'DSC_1.NEF'), ['DSC_1.xmp']);
});

test('moveSidecars: follows a -2 rename and never overwrites existing edits', () => {
  const { keeps, favs } = shoot();
  fs.writeFileSync(path.join(keeps, 'IMG_1.CR3.xmp'), 'their edits');
  fs.writeFileSync(path.join(favs, 'IMG_1.CR3'), 'mine');
  fs.writeFileSync(path.join(favs, 'IMG_1.CR3.xmp'), 'my edits');
  sortStyleMove(favs, 'IMG_1.CR3', keeps, 'IMG_1-2.CR3');
  assert.equal(fs.readFileSync(path.join(keeps, 'IMG_1-2.CR3.xmp'), 'utf8'), 'my edits');
  assert.equal(fs.readFileSync(path.join(keeps, 'IMG_1.CR3.xmp'), 'utf8'), 'their edits');
});
