import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { listDcimImageDirs, linuxCardRoots } from '../lib/drives.js';

function writeImages(dir, names) {
  fs.mkdirSync(dir, { recursive: true });
  for (const name of names) {
    fs.writeFileSync(path.join(dir, name), '');
  }
}

// ─── listDcimImageDirs ──────────────────────────────────────────────────
// Used by the standard DCIM path in detectCameraDrives. Pre-fix, this took
// ALL subdirs of DCIM unconditionally — a stale empty 100EOS5D after a card
// reformat would show up as a zero-image "shoot" in the drive picker.
// The fallback path (findImageFolders) has always filtered by image count;
// the standard path now matches.

test('listDcimImageDirs: returns subdirs containing images', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-dcim-list-'));
  try {
    const dcim = path.join(root, 'DCIM');
    writeImages(path.join(dcim, '100EOS5D'), ['IMG_0001.CR3', 'IMG_0002.CR3']);
    writeImages(path.join(dcim, '101EOS5D'), ['IMG_0003.CR3']);

    const result = listDcimImageDirs(dcim);
    assert.equal(result.length, 2);
    assert.deepEqual(
      result.sort(),
      [path.join(dcim, '100EOS5D'), path.join(dcim, '101EOS5D')].sort(),
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('listDcimImageDirs: skips empty subdirs (stale folders after card reformat)', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-dcim-empty-'));
  try {
    const dcim = path.join(root, 'DCIM');
    // Real card: 100EOS5D has photos, 101EOS5D was emptied after copying off
    writeImages(path.join(dcim, '100EOS5D'), ['IMG_0001.CR3']);
    fs.mkdirSync(path.join(dcim, '101EOS5D'), { recursive: true });

    const result = listDcimImageDirs(dcim);
    assert.equal(result.length, 1);
    assert.equal(result[0], path.join(dcim, '100EOS5D'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('listDcimImageDirs: skips files at the DCIM root (only subdirectories)', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-dcim-files-'));
  try {
    const dcim = path.join(root, 'DCIM');
    fs.mkdirSync(dcim, { recursive: true });
    // Some cards drop MISC files or .ind index files at the DCIM root
    fs.writeFileSync(path.join(dcim, 'MISC.IND'), '');
    fs.writeFileSync(path.join(dcim, 'rogue.JPG'), '');
    writeImages(path.join(dcim, '100EOS5D'), ['IMG_0001.CR3']);

    const result = listDcimImageDirs(dcim);
    assert.equal(result.length, 1);
    assert.equal(result[0], path.join(dcim, '100EOS5D'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('listDcimImageDirs: empty DCIM → empty array', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-dcim-bare-'));
  try {
    const dcim = path.join(root, 'DCIM');
    fs.mkdirSync(dcim, { recursive: true });
    assert.deepEqual(listDcimImageDirs(dcim), []);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ─── linuxCardRoots ─────────────────────────────────────────────────────
// Fedora, Arch and openSUSE (udisks2) mount cards under /run/media/<user>;
// before 1.6.1 Shelf only looked in /media/<user> and /mnt there.

test('linuxCardRoots: covers Debian/Ubuntu, udisks2 distros and manual mounts', () => {
  assert.deepEqual(linuxCardRoots('someone'), ['/media/someone', '/run/media/someone', '/mnt']);
});

test('linuxCardRoots: without a user name, only /mnt', () => {
  assert.deepEqual(linuxCardRoots(undefined), ['/mnt']);
});
