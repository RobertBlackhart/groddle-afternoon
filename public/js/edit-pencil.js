/**
 * Tiny Speck's edit pencil (glitch-client TSEngineAssets/src/assets/graphics/edit_icon.png, CC0; the
 * CraftyBot job card's edit button, CraftyJobDetailsUI.as 190-194, edit_icon_hover.png on hover),
 * traced as vectors in the bitmap's own 15 x 14 grid so it stays sharp at any zoom, the way
 * tools/classic-art/hd-art.mjs traces the teensy signpost: the same shape, box and colours.
 *
 * The bitmap is one colour (#025b74, hover #d67712) at 45 degrees, bottom left to top right, in three
 * parts split by one-pixel gaps: the tip (its point at the bottom left), the body, and the cap. Its
 * long edges run along x + y = 10 and x + y = 19 (pixel centres of the anti-aliased rims), the tip's
 * gap along x - y = -8 and the cap's along x - y = 6.
 */
export const EDIT_PENCIL = Object.freeze({
  w: 15,
  h: 14,
  colour: 0x025b74,
  hover: 0xd67712,
  parts: Object.freeze({
    tip: Object.freeze([0.7, 9.3, 5.2, 13.8, 0, 14]),
    body: Object.freeze([1.3, 8.7, 7.7, 2.3, 12.2, 6.8, 5.8, 13.2]),
    cap: Object.freeze([8.3, 1.7, 10.2, -0.2, 10.9, -0.2, 14.9, 3.8, 14.9, 4.5, 12.8, 6.2]),
  }),
});

/**
 * Draw the pencil into a PIXI.Graphics, `size` px tall, its box's top left at (x, y).
 * @param {PIXI.Graphics} g
 * @param {{ x?: number, y?: number, size?: number, colour?: number }} [opts]
 */
export function drawEditPencil(g, { x = 0, y = 0, size = EDIT_PENCIL.h, colour = EDIT_PENCIL.colour } = {}) {
  const k = size / EDIT_PENCIL.h;
  for (const pts of Object.values(EDIT_PENCIL.parts)) {
    g.poly(pts.map((v, i) => (i % 2 ? y + v * k : x + v * k))).fill({ color: colour });
  }
  return g;
}
