import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { movePhoto, revertMoves, sidecarsFor } from '../lib/move.js';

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
