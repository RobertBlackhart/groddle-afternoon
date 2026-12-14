/**
 * DAY/NIGHT SKIES (#749, ours): the clock's sky drawn on a scene's own background, the part every
 * background that is not a public street shares (street-render.js draws a street's): the stars, the
 * meteor Graphics and the far pieces' tints, one look at a time (js/sky-clock.js skyLook).
 *
 * Used by the home street and back yard (features/homes-feature.js drawLandscape), the apartment's
 * balcony (apartmentBackground, #1044) and the Visiting Stone's neighbour streets
 * (features/neighbour-scene.js). A background that wants the clock's sky:
 *   - calls clockSkyView with `paint(look)` (redraw its sky: look null is its own day sky) and
 *     `tint(look)` (tint its far pieces by depth with farLayerTint; null puts them back);
 *   - puts its `setSkyLook`, `skyLookNow` and `meteorLayer` on the root, with `skyGradient`
 *     ({ top, bottom } hex, `ownStars`) and `homePlace` (sky-clock.js HOME_PLACES), and calls
 *     `place` from its updateParallax so the stars and meteors stay pinned to the view;
 *   - a background with a landscape under open sky (the home street, a house's back yard, a neighbour's street)
 *     also puts `skyOrbLayer` on the root, for the sun and moon (features/sky-orb-feature.js), with `streetW` its
 *     width, `horizonY` the world y where its field meets the hills (the arc spans the sky above it, not the ground
 *     under it) and `far` its farthest painted layer ({ f }: its parallax, farOrbLayer), which the body rides as a
 *     street's sky layer (sky-orb.js orbInSky), so it does not follow you along the street; from the back yard's
 *     room too, behind the house (its zIndex 0 over the layer's orbZ), as the yard's sky is. An apartment's balcony and a treehouse's ledge and yard
 *     are drawn without parallax (no far layer to ride), so they offer none.
 * game.js applySkyClock does the rest (the look once a game minute, the world tint, meteors).
 */
import { starField } from './sky-clock.js?v=98daf61b';

/**
 * PURE: a home landscape's farthest painted layer for the sun and moon to ride ({ f }: the smallest parallax among its
 * `layers`, each `{ f }`), or null with none (the body then keeps to the view).
 */
export function farOrbLayer(layers) {
  const fs = (layers || []).map((l) => Number(l?.f)).filter((f) => Number.isFinite(f) && f >= 0 && f < 1);
  return fs.length ? { f: Math.min(...fs) } : null;
}

/** The star field's least size: drawn again wider for a wider view. */
export const STAR_FIELD_MIN = Object.freeze({ w: 2048, h: 900 });

/**
 * The clock sky on `parent` (a Pixi Container: sortable, or the pieces' order must not matter).
 * `starZ` / `meteorZ`: where the stars and the meteors stand among the parent's children (the stars
 * just over the sky, the meteors in front of the furthest piece and behind the nearer ones).
 * `orbZ`: the sun and moon's place, just over the stars and behind every piece.
 * Returns { setSkyLook(look) -> changed, skyLookNow(), meteorLayer(), skyOrbLayer(), place(camX, camY, vpW, skyH, vpH) }.
 */
export function clockSkyView(PIXI, parent, { paint = () => {}, tint = () => {}, starZ = -99.5, meteorZ = -98.5, orbZ = -99.4, streetW = 0, horizonY = 0, far = null, field = STAR_FIELD_MIN } = {}) {
  let key = 'day';
  let now = null;
  let stars = null;
  let meteors = null;
  let orbs = null;
  const drawStars = (w, h) => {
    if (!stars) {
      stars = new PIXI.Graphics();
      stars.label = 'sky-stars';
      stars.zIndex = starZ;
      parent.addChild(stars);
    } else {
      stars.clear();
    }
    for (const star of starField(w, h, 7)) stars.circle(star.x, star.y, star.r).fill({ color: 0xffffff, alpha: star.alpha });
    stars.fieldW = w;
    stars.fieldH = h;
  };
  // Meteors (js/meteor-shower.js, ours): a layer pinned to the view as the stars are.
  const meteorLayer = () => {
    if (!meteors) {
      // #1045: a Container of each streak's pieces (meteor-shower.js drawMeteorStreaks builds them once and moves them).
      meteors = new PIXI.Container();
      meteors.label = 'sky-meteors';
      meteors.newGraphics = () => new PIXI.Graphics();
      meteors.zIndex = meteorZ;
      meteors.viewW = 0;
      meteors.viewH = 0;
      parent.addChild(meteors);
    }
    return meteors;
  };
  // SKY ORB (js/sky-orb.js): a layer pinned to the view as the stars are; the feature reads its view size, the
  // camera, the street's width and where the landscape's farthest layer stands (`far`: layerX, layerW; no layer
  // height, so the arc's height is measured from the view, orbSkyHeight). No `far`: layerW 0, the view itself.
  const skyOrbLayer = () => {
    if (!orbs) {
      orbs = new PIXI.Container();
      orbs.label = 'sky-orbs';
      orbs.zIndex = orbZ;
      Object.assign(orbs, { viewW: 0, viewH: 0, camX: 0, camY: 0, layerX: 0, layerY: 0, layerW: 0, layerH: 0, streetW });
      parent.addChild(orbs);
    }
    return orbs;
  };
  const setSkyLook = (look) => {
    const next = look && !look.day ? look : null;
    const k = next ? next.key : 'day';
    if (k === key) return false;
    key = k;
    now = next;
    paint(next);
    if (next && next.stars > 0) {
      if (!stars) drawStars(field.w, field.h);
      stars.visible = true;
      stars.alpha = next.stars;
    } else if (stars) {
      stars.visible = false;
    }
    tint(next);
    return true;
  };
  const place = (camX, camY, vpW, skyH, vpH = skyH) => {
    if (meteors) Object.assign(meteors, { x: camX, y: camY, viewW: vpW, viewH: skyH });
    if (orbs) {
      // viewH: the height the arc spans (orbInSky's vpH). A street's is its location view's; a home landscape's view
      // shows the field and the soil under the sky, so its arc spans the sky down to the field's top (horizonY),
      // never less than SKY_ORB_MIN_SKY of the view.
      orbs.x = camX;
      orbs.y = camY;
      orbs.viewW = vpW;
      orbs.viewH = orbSkyHeight(horizonY, camY, vpH);
      orbs.camX = camX;
      orbs.camY = camY;
      // The farthest layer's left end in the view: a landscape layer sits at camX * (1 - f) in the world (homes-feature
      // updateParallax), so in the view at -camX * f.
      // Its width: as much of it as the camera reaches from one end of the street to the other.
      if (far && far.f >= 0 && streetW > 0) {
        orbs.layerX = -camX * far.f;
        orbs.layerW = Math.max(vpW, streetW * far.f + vpW * (1 - far.f));
      }
    }
    if (stars?.visible) {
      if (vpW > stars.fieldW || skyH > stars.fieldH) drawStars(Math.max(stars.fieldW, Math.ceil(vpW)), Math.max(stars.fieldH, Math.ceil(skyH)));
      stars.x = camX;
      stars.y = camY;
    }
  };
  return { setSkyLook, skyLookNow: () => now, meteorLayer, skyOrbLayer, place };
}

/** The least share of a view a home landscape's sun and moon arc spans. */
export const SKY_ORB_MIN_SKY = 0.35;

/** PURE: the height a home landscape's arc spans: from the view's top to its field's top (`horizonY`, world y), or the view. */
export function orbSkyHeight(horizonY, camY, vpH) {
  const h = Number(vpH) || 0;
  if (!(Number(horizonY) > 0)) return h;
  return Math.min(h, Math.max(h * SKY_ORB_MIN_SKY, Number(horizonY) - (Number(camY) || 0)));
}

/** PURE: two 0xrrggbb colours multiplied (a Pixi tint over a tinted piece). */
export function multiplyColour(a, b) {
  const ch = (s) => Math.round((((a >> s) & 255) * ((b >> s) & 255)) / 255);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
