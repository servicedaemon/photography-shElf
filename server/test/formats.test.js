import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IMAGE_RE, RAW_RE, VALID_FILENAME, PHOTO_EXTENSIONS } from '../lib/formats.js';
import { VALID_FILENAME as VALIDATE_RE } from '../lib/validate.js';
import { IMAGE_RE as DISCOVERY_RE } from '../lib/image-discovery.js';

test('formats: Olympus/OM, Panasonic and Pentax raws are photos and convertible', () => {
  for (const name of ['P1010001.ORF', 'P1000001.rw2', 'IMGP0001.PEF']) {
    assert.ok(IMAGE_RE.test(name), `IMAGE_RE should match ${name}`);
    assert.ok(RAW_RE.test(name), `RAW_RE should match ${name}`);
    assert.ok(VALID_FILENAME.test(name), `VALID_FILENAME should match ${name}`);
  }
});

test('formats: DNG, JPEG and TIFF are photos but not raws to convert', () => {
  for (const name of ['a.DNG', 'a.jpg', 'a.jpeg', 'a.tif', 'a.TIFF']) {
    assert.ok(IMAGE_RE.test(name), `IMAGE_RE should match ${name}`);
    assert.ok(!RAW_RE.test(name), `RAW_RE should not match ${name}`);
  }
});

test('formats: sidecars, video and unsupported types are not photos', () => {
  for (const name of ['a.ORF.xmp', 'a.xmp', 'a.MOV', 'a.MP4', 'a.HEIC', 'a.png', 'a.orf.bak']) {
    assert.ok(!IMAGE_RE.test(name), `IMAGE_RE should not match ${name}`);
  }
});

test('formats: VALID_FILENAME still refuses paths and odd leading characters', () => {
  for (const name of ['../a.ORF', 'dir/a.RW2', '.hidden.PEF', '-a.NEF', 'a (1).CR3']) {
    assert.ok(!VALID_FILENAME.test(name), `VALID_FILENAME should refuse ${name}`);
  }
});

test('formats: every module uses the shared list', () => {
  assert.equal(VALIDATE_RE, VALID_FILENAME);
  assert.equal(DISCOVERY_RE, IMAGE_RE);
});

test('formats: for the 1.6.0 formats, the generated patterns agree with the old literals', () => {
  const OLD_IMAGE = /\.(cr3|cr2|arw|nef|raf|dng|jpg|jpeg|tif|tiff)$/i;
  const OLD_VALID = /^[\w][\w. -]*\.(cr3|cr2|arw|nef|raf|dng|jpg|jpeg|tif|tiff)$/i;
  const OLD_RAW = /\.(cr3|cr2|arw|nef|raf)$/i;
  const names = [];
  for (const ext of [
    'cr3',
    'CR2',
    'arw',
    'NEF',
    'Raf',
    'dng',
    'JPG',
    'jpeg',
    'TIF',
    'tiff',
    'xmp',
    'mov',
  ]) {
    for (const base of ['IMG_0001', 'a b-c.d', '_x', '-x', '.x', 'x(1)', '../x', 'ü', '']) {
      names.push(`${base}.${ext}`, `${base}.${ext}.xmp`, `${base}${ext}`);
    }
  }
  for (const name of names) {
    assert.equal(IMAGE_RE.test(name), OLD_IMAGE.test(name), `IMAGE_RE ${name}`);
    assert.equal(VALID_FILENAME.test(name), OLD_VALID.test(name), `VALID_FILENAME ${name}`);
    assert.equal(RAW_RE.test(name), OLD_RAW.test(name), `RAW_RE ${name}`);
  }
  assert.ok(PHOTO_EXTENSIONS.includes('orf'));
});
