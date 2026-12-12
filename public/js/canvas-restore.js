/**
 * #1216 (R68, G1166's sibling): a 2D canvas drawn into a texture comes back blank after a GPU reset.
 * Chrome takes a canvas's pixels with the GPU process (every 2D canvas fires contextlost, then
 * contextrestored with nothing in it), and the restored WebGL context uploads the empty canvas, so
 * the picture drawn from it is gone until a reload: the sky's gradient, a sign's number keys, the
 * job "!" and the street's fades. repaintOnRestore paints such a canvas again on its own
 * contextrestored and uploads it.
 */

let repainted = 0;

/**
 * Paint `canvas` again with `paint(canvas)` whenever its 2D context is restored, then upload it:
 * `source` is the texture source drawn from it (or a function giving it), whose update() re-uploads.
 * Returns the canvas.
 */
export function repaintOnRestore(canvas, paint, source = null) {
  if (typeof canvas?.addEventListener !== 'function' || typeof paint !== 'function') return canvas;
  canvas.addEventListener('contextrestored', () => {
    try {
      paint(canvas);
    } catch (err) {
      console.warn('canvas repaint failed', err);
      return;
    }
    const s = typeof source === 'function' ? source() : source;
    if (s && !s.destroyed) s.update?.();
    repainted += 1;
  });
  return canvas;
}

/** QA: canvases painted again since boot. */
export const canvasesRepainted = () => repainted;
