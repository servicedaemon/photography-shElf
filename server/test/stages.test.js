import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectStage } from '../lib/stages.js';

test('detectStage: Favorites subfolder is FINAL', () => {
  assert.equal(detectStage('/Users/someone/Pictures/sorted/Keeps - 04-2026 - Shoot/Favorites'), 'FINAL');
});

test('detectStage: Favorites - MM-YYYY folder is FINAL', () => {
  assert.equal(detectStage('/Users/someone/Pictures/sorted/Favorites - 04-2026 - Shoot'), 'FINAL');
});

test('detectStage: Keeps - MM-YYYY folder is HEROES', () => {
  assert.equal(detectStage('/Users/someone/Pictures/sorted/Keeps - 04-2026 - Rooftop Portraits'), 'HEROES');
});

test('detectStage: arbitrary folder is CULL', () => {
  assert.equal(detectStage('/Users/someone/media/photography/2026-04 - Shoot/unsorted'), 'CULL');
});

test('detectStage: empty path defaults to CULL', () => {
  assert.equal(detectStage(''), 'CULL');
});

test('detectStage: trailing slash does not break detection', () => {
  assert.equal(detectStage('/some/Keeps - 04-2026 - X/'), 'HEROES');
});

test('detectStage: Windows trailing backslash does not break detection', () => {
  assert.equal(detectStage('C:\\Users\\ava\\Keeps - 04-2026 - X\\'), 'HEROES');
});

test('detectStage: Windows Favorites subfolder is FINAL', () => {
  assert.equal(detectStage('C:\\Users\\ava\\Keeps - 04-2026 - X\\Favorites'), 'FINAL');
});

test('detectStage: inline shoot keeps/ (lowercase) is HEROES', () => {
  assert.equal(detectStage('/Users/someone/media/photography/2026-03 - Studio/keeps'), 'HEROES');
});

test('detectStage: lowercase favorites/ is FINAL', () => {
  assert.equal(detectStage('/Users/someone/Pictures/2026-04 - X/favorites'), 'FINAL');
});

test('detectStage: edited/ is FINAL', () => {
  assert.equal(detectStage('/Users/someone/Pictures/2026-04 - X/edited'), 'FINAL');
});

test('detectStage: rejects/ stays CULL', () => {
  assert.equal(detectStage('/Users/someone/Pictures/2026-04 - X/rejects'), 'CULL');
});

test('detectStage: unsorted/ stays CULL', () => {
  assert.equal(detectStage('/Users/someone/Pictures/2026-04 - X/unsorted'), 'CULL');
});
