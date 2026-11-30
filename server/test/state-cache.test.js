// Marks made in quick succession must all survive. Before 1.6.1 getState
// read the file back while setState's write was still debounced, so the
// second of three rapid marks vanished (and Sort sent that photo to UNSORTED).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// state.js picks its folder from the home directory at import time, so point
// it at a throwaway one first (APPDATA is what it uses on Windows).
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-state-'));
process.env.HOME = home;
process.env.APPDATA = home;
const { getState, setState, keyFor } = await import('../lib/state.js');

test('getState: rapid marks see each other before the debounced write lands', () => {
  const source = path.join(home, 'card');
  for (const [filename, status] of [
    ['A.PEF', 'keep'],
    ['B.ORF', 'favorite'],
    ['C.RW2', 'reject'],
  ]) {
    const state = getState(source);
    state[filename] = status;
    setState(source, state);
  }
  assert.deepEqual(getState(source), { 'A.PEF': 'keep', 'B.ORF': 'favorite', 'C.RW2': 'reject' });
});

test('getState: returns a copy, so a caller that never saves changes nothing', () => {
  const source = path.join(home, 'card2');
  setState(source, { 'A.PEF': 'keep' });
  getState(source)['A.PEF'] = 'reject';
  assert.deepEqual(getState(source), { 'A.PEF': 'keep' });
});

test('setState: the file catches up after the debounce', async () => {
  const source = path.join(home, 'card3');
  setState(source, { 'A.PEF': 'keep' });
  setState(source, { 'A.PEF': 'keep', 'B.ORF': 'favorite' });
  await new Promise((r) => setTimeout(r, 250));
  const file = path.join(home, '.shelf', 'states', `${keyFor(source)}.json`);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), {
    'A.PEF': 'keep',
    'B.ORF': 'favorite',
  });
});
