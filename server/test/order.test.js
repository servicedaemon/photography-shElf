import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyOrder } from '../lib/order.js';

test('applyOrder: no saved order → alphabetical copy', () => {
  const files = ['A.NEF', 'B.NEF', 'C.NEF'];
  const out = applyOrder(files, []);
  assert.deepEqual(out, files);
  assert.notEqual(out, files);
});

test('applyOrder: saved order wins for known files', () => {
  assert.deepEqual(applyOrder(['A.NEF', 'B.NEF', 'C.NEF'], ['C.NEF', 'A.NEF', 'B.NEF']), [
    'C.NEF',
    'A.NEF',
    'B.NEF',
  ]);
});

test('applyOrder: files that left the folder are dropped', () => {
  assert.deepEqual(applyOrder(['A.NEF', 'C.NEF'], ['C.NEF', 'B.NEF', 'A.NEF']), ['C.NEF', 'A.NEF']);
});

test('applyOrder: newcomer lands after its alphabetical predecessor', () => {
  // User put C first; B is dragged in from another folder → sits after A.
  assert.deepEqual(applyOrder(['A.NEF', 'B.NEF', 'C.NEF'], ['C.NEF', 'A.NEF']), [
    'C.NEF',
    'A.NEF',
    'B.NEF',
  ]);
});

test('applyOrder: newcomer with no predecessor goes first', () => {
  assert.deepEqual(applyOrder(['A.NEF', 'B.NEF', 'C.NEF'], ['C.NEF', 'B.NEF']), [
    'A.NEF',
    'C.NEF',
    'B.NEF',
  ]);
});

test('applyOrder: several newcomers keep their alphabetical run', () => {
  assert.deepEqual(applyOrder(['A', 'B', 'C', 'D', 'E'], ['E', 'A']), ['E', 'A', 'B', 'C', 'D']);
});
