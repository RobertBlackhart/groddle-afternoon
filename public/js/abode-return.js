/**
 * #1691 (Austin 2026-12-21, Round 27): Remember the player's Ur street when teleporting to a
 * Treehouse or Apartment via shortcut (matching #1418 Group Hall and #1421 Testers' Lab), so:
 * - Map Shortcuts and X -> B ("Back to world") offer Return to Ur from both the porch/floor and
 *   inside the Treehouse/Apartment,
 * - hopping Treehouse/Apartment -> Home preserves that Ur street for Home's Return to Ur, and
 * - walking into a Treehouse/Apartment through its street door (without a shortcut) keeps Glitch's
 *   leave-by-the-door behavior untouched.
 *
 * Pure rules: no DOM, no Pixi, no storage.
 */

const INTERNAL_TSID_RE = /^(?:RH_HOME_|GIFTESTERSLAB01$|GIFWEIRD)/;

export function cleanAbodeOriginSpot(spot) {
  if (!spot || typeof spot !== 'object') return null;
  if (spot.apartment) return null;
  const tsid = String(spot.tsid || '').trim();
  if (!tsid || INTERNAL_TSID_RE.test(tsid)) return null;
  return {
    tsid,
    label: String(spot.label || '').slice(0, 80),
    hubName: String(spot.hubName || '').slice(0, 80),
    x: Number.isFinite(Number(spot.x)) ? Math.round(Number(spot.x)) : null,
    y: Number.isFinite(Number(spot.y)) ? Math.round(Number(spot.y)) : null,
  };
}

/**
 * Snapshot the Ur street to return to before running a Treehouse or Apartment shortcut.
 * Preserves an already-saved Ur origin when hopping between places (Home, Group Hall, Lab,
 * Treehouse, Apartment), and never stores the destination block itself as an origin.
 */
export function snapshotAbodeOrigin(engine, { current = null, targetBlock = '', sameBlock = (a, b) => a === b } = {}) {
  const existing = cleanAbodeOriginSpot(current);
  if (existing) return existing;

  const fromPlace = cleanAbodeOriginSpot(engine?.query?.('placeReturnTo', engine));
  if (fromPlace) return fromPlace;

  const homeCtx = engine?.homeContext?.();
  if (homeCtx?.inHome) {
    const fromHome = cleanAbodeOriginSpot(homeCtx.returnLocation) || cleanAbodeOriginSpot(homeCtx.wayOut);
    if (fromHome) return fromHome;
  }

  if (engine?.inScene?.()) {
    const fromScene = cleanAbodeOriginSpot(engine.sceneReturnTo);
    if (fromScene) return fromScene;
  }

  const tsid = String(engine?.streetTsid || engine?.street?.tsid || '').trim();
  if (targetBlock && tsid && sameBlock(tsid, targetBlock)) return null;
  return cleanAbodeOriginSpot({
    tsid,
    label: engine?.street?.label || '',
    hubName: engine?.street?.hubName || '',
    x: engine?.player?.x,
    y: engine?.player?.y,
  });
}

/**
 * True while the player is still on the shortcut's target block or inside its own interior room.
 */
export function abodeReturnStillValid(saved, streetTsid, { interiorTsid = '', sameBlock = (a, b) => a === b } = {}) {
  if (!saved?.tsid || !saved?.block) return false;
  const tsid = String(streetTsid || '').trim();
  if (!tsid) return false;
  if (interiorTsid && tsid === interiorTsid) return true;
  return Boolean(sameBlock(tsid, saved.block));
}
