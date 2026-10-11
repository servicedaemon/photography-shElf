import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keyFor } from '../lib/state.js';

test('keyFor: sibling shoot folders get distinct keys (pre-1.6 truncation bug)', () => {
  const root = '/Users/someone/media/photography/2026 - 10 - Studio Portraits';
  const keys = ['KEEPS', 'FAVORITES', 'REJECTS', 'UNSORTED'].map((s) => keyFor(`${root}/${s}`));
  assert.equal(new Set(keys).size, 4);
  assert.notEqual(
    keyFor('/Users/someone/media/photography/2026 - 08 - A/KEEPS'),
    keyFor('/Users/someone/media/photography/2026 - 08 - B/KEEPS'),
  );
});

test('keyFor: stable and filesystem-safe', () => {
  assert.equal(keyFor('/a/b'), keyFor('/a/b'));
  assert.match(keyFor('/a/b with spaces/ü'), /^[0-9a-f]{40}$/);
});
