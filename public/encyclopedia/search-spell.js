/**
 * #1740 (I741; ours): American and Commonwealth spellings find each other in the encyclopedia. Tiny Speck
 * wrote in both (General Vapour, "Vapor Mortis"), and players type their own, so each word is read as one
 * spelling (the American) on both sides before they are compared. Only the search reads it: no page, name
 * or answer changes its spelling. PURE, no DOM.
 */

/** Words with a spelling of their own (after search-core.js stem: singular). */
const WORDS = Object.freeze({
  aeroplane: 'airplane', aluminium: 'aluminum', artefact: 'artifact', axe: 'ax', catalogue: 'catalog', cosy: 'cozy',
  defence: 'defense', dialogue: 'dialog', doughnut: 'donut', draught: 'draft', fulfil: 'fulfill', grey: 'gray', greyish: 'grayish',
  jewellery: 'jewelry', licence: 'license', manoeuvre: 'maneuver', mould: 'mold', mouldy: 'moldy', moustache: 'mustache',
  offence: 'offense', plough: 'plow', practise: 'practice', programme: 'program', pyjama: 'pajama', sceptic: 'skeptic',
  sceptical: 'skeptical', skilful: 'skillful', smoulder: 'smolder', sulphur: 'sulfur', tyre: 'tire', whiskey: 'whisky',
  woollen: 'woolen', yoghurt: 'yogurt',
});
/** colour, colourful, neighbourhood, honourable (never your, flour, sour, court). */
const OUR = /^(dis|un)?(arm|behavi|cand|clam|col|endeav|fav|ferv|flav|glam|harb|hon|hum|lab|neighb|od|parl|ranc|rig|rum|sav|savi|splend|val|vap|vig)our/;
/** centre, fibre, theatre, philtre (never ogre, acre, are). */
const RE = /^(calib|cent|fib|kilomet|lit|lust|met|millimet|philt|sab|sepulch|somb|spect|theat)re$/;
/** crystallise, organised, specialisation (both sides are read alike, so "paradise" still finds itself). */
const ISE = /^(\w{3,}[^aeiou])is(e|ed|er|ing|ation)$/;
const YSE = /^(\w{2,})ys(e|ed|er|ing)$/;
/** travelled, channelling, jeweller (one l). */
const LL = /^(cancel|channel|counsel|dial|fuel|jewel|label|level|marvel|model|shovel|signal|snorkel|swivel|total|travel|tunnel)l(ed|er|ing|ous)$/;

const known = new Map();

/** A folded, stemmed word in the one spelling the search compares. */
export function spell(w) {
  let s = known.get(w);
  if (s === undefined) {
    s = Object.hasOwn(WORDS, w) ? WORDS[w]
      : w.replace(OUR, '$1$2or').replace(RE, '$1er').replace(ISE, '$1iz$2').replace(YSE, '$1yz$2').replace(LL, '$1$2');
    known.set(w, s);
  }
  return s;
}
