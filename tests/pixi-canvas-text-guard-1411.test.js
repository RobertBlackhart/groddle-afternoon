/**
 * #1411 Part A: Pixi 8.23's CanvasTextPipe.updateRenderable calls `gpuText._batcher.updateElement(gpuText)`
 * without checking whether `_batcher` is present. On Apple M3 (and any time a CanvasText's gpuText has
 * not been batched yet or was unloaded), `_batcher` is null and throws mid-frame.
 *
 * installPixiFixes guards CanvasTextPipe.prototype.validateRenderable and updateRenderable so a missing
 * `_batcher` triggers an instruction rebuild (validateRenderable -> true, renderGroup.structureDidChange = true)
 * instead of throwing.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { installPixiFixes } from '../public/js/pixi-fixes.js?v=61fd7b8a';

function makeMockPixi() {
  let validateCalls = 0;
  let updateCalls = 0;
  class CanvasTextPipe {
    constructor(gpuMap) {
      this._gpuMap = gpuMap;
    }
    _getGpuText(renderable) {
      return this._gpuMap.get(renderable) ?? null;
    }
    validateRenderable(renderable) {
      validateCalls += 1;
      return Boolean(renderable._didTextUpdate);
    }
    updateRenderable(renderable) {
      updateCalls += 1;
      const gpuText = this._getGpuText(renderable);
      gpuText._batcher.updateElement(gpuText);
    }
  }
  return {
    PIXI: { CanvasTextPipe },
    counts: () => ({ validateCalls, updateCalls }),
  };
}

describe('#1411: installPixiFixes guards CanvasTextPipe against null _batcher', () => {
  it('prevents null.updateElement throw, sets structureDidChange, and forces validateRenderable rebuild', () => {
    const { PIXI, counts } = makeMockPixi();
    installPixiFixes(PIXI);
    assert.equal(PIXI.CanvasTextPipe.prototype.__groddleCanvasTextBatcherGuarded, true);

    const unbatched = { _didTextUpdate: false, renderGroup: { structureDidChange: false } };
    const parentGroupOnly = { _didTextUpdate: false, parentRenderGroup: { structureDidChange: false } };
    const batchedElements = [];
    const batched = { _didTextUpdate: false, renderGroup: { structureDidChange: false } };
    const batchedGpu = { _batcher: { updateElement: (el) => batchedElements.push(el) } };

    const pipe = new PIXI.CanvasTextPipe(new Map([
      [unbatched, { _batcher: null }],
      [parentGroupOnly, { _batcher: null }],
      [batched, batchedGpu],
    ]));

    // Null _batcher: validateRenderable returns true without calling original; updateRenderable marks structureDidChange and does not throw.
    assert.equal(pipe.validateRenderable(unbatched), true);
    assert.doesNotThrow(() => pipe.updateRenderable(unbatched));
    assert.equal(unbatched.renderGroup.structureDidChange, true);
    assert.deepEqual(counts(), { validateCalls: 0, updateCalls: 0 });

    // Falls back to parentRenderGroup when renderGroup is not set.
    assert.doesNotThrow(() => pipe.updateRenderable(parentGroupOnly));
    assert.equal(parentGroupOnly.parentRenderGroup.structureDidChange, true);

    // Valid _batcher: both methods delegate to the originals normally.
    assert.equal(pipe.validateRenderable(batched), false);
    batched._didTextUpdate = true;
    assert.equal(pipe.validateRenderable(batched), true);
    pipe.updateRenderable(batched);
    assert.equal(batched.renderGroup.structureDidChange, false);
    assert.deepEqual(batchedElements, [batchedGpu]);
    assert.deepEqual(counts(), { validateCalls: 2, updateCalls: 1 });
  });

  it('is idempotent and safe when CanvasTextPipe is absent', () => {
    const { PIXI } = makeMockPixi();
    installPixiFixes(PIXI);
    const wrappedUpdate = PIXI.CanvasTextPipe.prototype.updateRenderable;
    const wrappedValidate = PIXI.CanvasTextPipe.prototype.validateRenderable;
    installPixiFixes(PIXI);
    assert.equal(PIXI.CanvasTextPipe.prototype.updateRenderable, wrappedUpdate);
    assert.equal(PIXI.CanvasTextPipe.prototype.validateRenderable, wrappedValidate);

    assert.doesNotThrow(() => installPixiFixes({}));
    assert.doesNotThrow(() => installPixiFixes(null));
  });
});
