import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isHighEfficiencyNef } from '../routes/convert.js';

test('isHighEfficiencyNef: catches both HE variants exiftool reports', () => {
  assert.equal(isHighEfficiencyNef('High Efficiency*'), true);
  assert.equal(isHighEfficiencyNef('High Efficiency'), true);
});

test('isHighEfficiencyNef: classic NEF compressions are dnglab-safe', () => {
  for (const v of [
    'Lossless',
    'Lossy (type 2)',
    'Uncompressed',
    'Nikon NEF Compressed',
    '',
    undefined,
  ]) {
    assert.equal(isHighEfficiencyNef(v), false, String(v));
  }
});
