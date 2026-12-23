/**
 * COMMUNITY MAPS (phase A, plan 2.4; phase A+ players' own art, scratchpad maps-art-share): the limits on a player's map, one table for the game and the
 * site. The site's twin is groddle-afternoon-site src/BuilderOps.php PLAYER_LIMITS, the same keys and
 * numbers (json_encode of it equals this object); tests/builder-community.test.js holds the two
 * together, as tests/builder-keys.test.js does for tools/builder/limits.mjs.
 *
 * The admin builder's limits are validate.js LIMITS (spec 12); a player's map is smaller, because
 * it runs on the player's own machine and is saved on the live site:
 *
 *   streets            streets in one map (admin 40; 4 in phase A+, 6 and then 8 since 2026-12-22)
 *   boundsW, boundsH   a street's bounds (admin 8000 x 6000)
 *   layers, decos, platforms   per street (admin 24 / 1500 / 600)
 *   forkDecos          decos a copy of a shipped street may keep (its source names the street: js/street-changes.js originalOf)
 *   forkW, forkH, forkLayers, forkPlatforms   how big such a copy may be: as its street is, up to the admin's limits
 *   connects           arms on one signpost (the game draws four)
 *   zoneBytes          the zone document, as JSON (admin 4 MB)
 *   opsPerBatch        ops in one batch (admin 500)
 *   writesPerMinute    ops batches a minute (admin 120)
 *   emitters, particles   ambient effects per street (admin 40 / 400)
 *   creatures          the maker's own animals and moving things per street (admin 60; js/map-creatures.js)
 *   gadgets            lava, steam lifts and rafts per street (admin 32; js/map-gadgets.js)
 *   rumble             the rumble's shake in px (admin warns over 16)
 *   populationPerClass, population, quoins   a street's population: each class, all together, quoins
 *   textureMB          a street's texture memory in MB; over it is an error (admin warns at 150, errs at 192);
 *                      a map's own art counts in it as an administrator's new art does
 *   artPieces          pieces of the player's own art one map may hold (each through the intake's checks,
 *                      BuilderIntake's MAX_BYTES and MAX_SIDE a piece)
 *   artMB              the kept bytes of a map's own art, all together, in MB
 *   thumbW, thumbH, thumbBytes   the map's picture (phase B), after re-encoding
 *
 * Plain data, no imports: the editor, the validator and the site's test read it as it is.
 */
export const PLAYER_LIMITS = Object.freeze({
  streets: 8,
  boundsW: 6000,
  boundsH: 3000,
  layers: 12,
  decos: 800,
  forkDecos: 1500,
  forkW: 8000,
  forkH: 6000,
  forkLayers: 24,
  forkPlatforms: 600,
  platforms: 200,
  connects: 4,
  zoneBytes: 524288,
  opsPerBatch: 200,
  writesPerMinute: 20,
  emitters: 10,
  particles: 150,
  creatures: 60,
  gadgets: 16,
  rumble: 8,
  populationPerClass: 12,
  population: 40,
  quoins: 30,
  textureMB: 160,
  artPieces: 160,
  artMB: 32,
  thumbW: 640,
  thumbH: 272,
  thumbBytes: 153600,
});

/** The reserved hub every player map lives in (its hubName is the map's title; maps/me hubId). */
export const PLAYER_HUB_ID = '899';
