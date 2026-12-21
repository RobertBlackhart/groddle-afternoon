import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UPDATE_TEXT } from '../public/js/update-check.js?v=64b2f702';

// #1676 (The Catface): "Save your game and reload" read as an order, so a new player hunted for a
// save button before pressing Update ready. The tip says the game saves itself.
test('the Update ready tip says the game saves itself', () => {
  assert.doesNotMatch(UPDATE_TEXT.tip, /^.*\bSave your game\b/);
  assert.match(UPDATE_TEXT.tip, /saves itself/);
  assert.doesNotMatch(UPDATE_TEXT.tip, /[–—]/);
});
