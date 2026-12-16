#!/usr/bin/env node
/**
 * Build the master Glitch Sound Reference Index (zero external dependencies).
 *
 * Scans all audio files across:
 *   - research/
 *   - wayback/
 *   - glitch-client/
 *   - spike/public/assets/audio/
 *
 * Merges:
 *   - glitch-GameServerJS/ announce_sound* call sites
 *   - spike/public/assets/content/sound-keys.json
 *   - spike/tools/sound/sounds-zip-map.json
 *   - spike/tools/sound/archiveorg-sfx-map.json
 *   - research/goodnight-groddle-archive/glitch-audio/Glitch Known Sound Files.csv
 *
 * Writes:
 *   - research/sound-index.json
 *   - research/SOUND_INDEX.md
 *
 * Run from spike root:
 *   node tools/sound/build-sound-index.mjs
 */

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SPIKE = join(HERE, '..', '..');
const AUDIT = join(SPIKE, '..');

const AUDIO_EXTS = new Set(['.mp3', '.ogg', '.wav', '.m4a', '.flac', '.aac', '.opus']);
const SCAN_ROOTS = [
  join(AUDIT, 'research'),
  join(AUDIT, 'wayback'),
  join(AUDIT, 'glitch-client'),
  join(SPIKE, 'public', 'assets', 'audio'),
];

const GSJS_DIR = process.env.GLITCH_GSJS || join(AUDIT, 'glitch-GameServerJS');
const KNOWN_CSV = join(AUDIT, 'research/goodnight-groddle-archive/glitch-audio/Glitch Known Sound Files.csv');
const SOUND_KEYS_JSON = join(SPIKE, 'public/assets/content/sound-keys.json');
const ZIP_MAP_JSON = join(SPIKE, 'tools/sound/sounds-zip-map.json');
const ARCHIVE_MAP_JSON = join(SPIKE, 'tools/sound/archiveorg-sfx-map.json');

const OUT_JSON = join(AUDIT, 'research/sound-index.json');
const OUT_MD = join(AUDIT, 'research/SOUND_INDEX.md');

const BATCH_GAP_SEC = 1800; // 30 minutes

const t0 = Date.now();

/** Parse RFC 4180 CSV lines into arrays of fields. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      // ignore CR
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Load fan notes from Glitch Known Sound Files.csv (filename -> note). */
function loadFanNotes() {
  const notes = new Map();
  if (!existsSync(KNOWN_CSV)) return notes;
  const rows = parseCsv(readFileSync(KNOWN_CSV, 'utf8'));
  for (const r of rows) {
    const file = (r[0] || '').trim();
    const note = r.slice(1).join(',').trim();
    if (!file || !note) continue;
    notes.set(file, note);
    notes.set(file.toLowerCase(), note);
  }
  return notes;
}

/** Recursively find files matching predicate, skipping ._* AppleDouble files. */
function walkFiles(dir, matchExt, out = []) {
  if (!existsSync(dir)) return out;
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (e.name.startsWith('._')) continue;
    const full = join(dir, e.name);
    if (e.isDirectory()) {
      walkFiles(full, matchExt, out);
    } else if (e.isFile()) {
      const ext = extname(e.name).toLowerCase();
      if (matchExt.has(ext)) out.push(full);
    }
  }
  return out;
}

/** Classify a relative path from AUDIT into a readable source collection bucket. */
function classifyCollection(rel) {
  if (rel.startsWith('spike/public/assets/audio/sfx/')) return 'shipped-sfx';
  if (rel.startsWith('spike/public/assets/audio/ambient/')) return 'shipped-ambient';
  if (rel.startsWith('spike/public/assets/audio/')) return 'shipped-root';
  if (rel.startsWith('research/audio-hunt/raw/sounds-zip-drive/')) return 'sounds-zip';
  if (rel.startsWith('research/sounds/flask-icloud-2026-12-03/')) return 'flask-icloud';
  if (rel.startsWith('research/audio-hunt/raw/slack_sfx/')) return 'slack-mirror';
  if (rel.startsWith('research/audio-hunt/raw/')) return 'audio-hunt-raw';
  if (rel.startsWith('research/audio-hunt/sounds-zip-handoff/')) return 'sounds-zip-handoff';
  if (rel.startsWith('research/goodnight-groddle-archive/')) return 'goodnight-groddle';
  if (rel.startsWith('research/audio-archiveorg/glitch-mmo-sfx-tiny-speck/')) return 'archiveorg-sfx';
  if (rel.startsWith('research/audio-archiveorg/glitch-mmo-tiny-speck-unused-sfx/')) return 'archiveorg-unused';
  if (rel.startsWith('research/audio-archiveorg/esquebeth-quest/')) return 'archiveorg-ringtones';
  if (rel.startsWith('research/audio-archiveorg/glitch-mmo-tiny-speck-music/')) return 'archiveorg-music';
  if (rel.startsWith('research/audio-archiveorg/')) return 'archiveorg-other';
  if (rel.startsWith('wayback/')) return 'wayback';
  if (rel.startsWith('glitch-client/')) return 'glitch-client';
  return 'research-other';
}

/** Parse <10digit>-<stem>.<ext> Tiny Speck CDN naming. */
function parseTsFilename(name) {
  const ext = extname(name);
  const base = name.slice(0, name.length - ext.length);
  const m = base.match(/^(\d{10})-(.+)$/);
  if (m) {
    const epoch = Number(m[1]);
    // Plausible Glitch era: 2009-01-01 .. 2015-01-01
    if (epoch >= 1230768000 && epoch <= 1420070400) {
      return {
        epoch,
        iso: new Date(epoch * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z'),
        stem: m[2],
      };
    }
  }
  return { epoch: null, iso: null, stem: base };
}

/** Normalize a filename stem into candidate uppercase key forms. */
function stemVariants(stem) {
  const norm = (s) => s.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  const raw = norm(stem);
  const out = new Set();
  if (!raw) return out;
  out.add(raw);

  // Strip trailing version & mix suffixes iteratively (e.g. _1.3, _30, _01, _louder, _fades, _remix, _v2, _-5db)
  let s = stem;
  for (let pass = 0; pass < 4; pass += 1) {
    const next = s
      .replace(/[\s_-]+(?:louder|quieter|final|fixed|corrected|remix|reedit|edit|copy|master|fades|loop|short|long|more_throaght|new|v\d+|-?\d+db)$/i, '')
      .replace(/[\s_-]+\d+\.\d+(?:\.\d+)?$/, '')
      .replace(/[\s_-]+(?:30|0\d)$/, '')
      .replace(/[\s_-]+$/, '');
    if (next === s || !next) break;
    s = next;
    const n = norm(s);
    if (n) out.add(n);
  }
  // Also strip a lone trailing version digit (e.g. Cubimal_Wind_Down_1 -> CUBIMAL_WIND_DOWN) when prefix is substantial
  const noSingleDigit = s.replace(/[\s_-]+\d$/, '');
  if (noSingleDigit !== s && norm(noSingleDigit).length >= 5) {
    out.add(norm(noSingleDigit));
  }
  return out;
}

const compactKey = (k) => k.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Blank JS comments (same logic as build-sound-keys.mjs) so live vs commented calls stay distinct. */
function blankComments(text) {
  const out = text.split('');
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    const d = text[i + 1];
    if (c === '/' && d === '/') {
      while (i < text.length && text[i] !== '\n') out[i++] = ' ';
    } else if (c === '/' && d === '*') {
      const end = text.indexOf('*/', i + 2);
      const stop = end < 0 ? text.length : end + 2;
      for (; i < stop; i += 1) if (text[i] !== '\n') out[i] = ' ';
    } else if (c === '"' || c === "'" || c === '`') {
      i += 1;
      while (i < text.length && text[i] !== c && (c === '`' || text[i] !== '\n')) i += text[i] === '\\' ? 2 : 1;
      i += 1;
    } else {
      i += 1;
    }
  }
  return out.join('');
}

/** Scan glitch-GameServerJS/ for all announce_sound* calls. */
function scanGsjsAnnounceSounds() {
  const calls = new Map(); // key -> { live: string[], commented: string[] }
  if (!existsSync(GSJS_DIR)) return calls;
  const files = walkFiles(GSJS_DIR, new Set(['.js']));
  const re = /announce_sound[a-z0-9_]*\(\s*['"]([A-Za-z0-9_]+)['"]/g;
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    if (!text.includes('announce_sound')) continue;
    const rel = relative(GSJS_DIR, file);
    const lines = text.split('\n');
    const code = blankComments(text).split('\n');
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(line))) {
        const key = m[1];
        if (!key || /_$/.test(key)) continue;
        const isCommented = line[m.index] !== ' ' && code[i]?.[m.index] === ' ';
        const rec = calls.get(key) || { live: [], commented: [] };
        const loc = `${rel}:${i + 1}`;
        if (isCommented) rec.commented.push(loc);
        else rec.live.push(loc);
        calls.set(key, rec);
      }
    }
  }
  return calls;
}

function mdEscape(s) {
  return String(s ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

// ── 1. Load metadata & fan notes ─────────────────────────────────────────────
const fanNotes = loadFanNotes();
const soundKeysData = JSON.parse(readFileSync(SOUND_KEYS_JSON, 'utf8'));
const catalog = soundKeysData.keys || {};
const zipMap = JSON.parse(readFileSync(ZIP_MAP_JSON, 'utf8'));
const archiveMap = JSON.parse(readFileSync(ARCHIVE_MAP_JSON, 'utf8'));
const gsjsCalls = scanGsjsAnnounceSounds();

// ── 2. Scan all audio files ──────────────────────────────────────────────────
const allPaths = [];
for (const root of SCAN_ROOTS) walkFiles(root, AUDIO_EXTS, allPaths);
allPaths.sort();

const blobsByMd5 = new Map(); // md5 -> { md5, sha256, bytes, paths: [] }
const filesList = [];
const collectionCounts = {};

for (const abs of allPaths) {
  const rel = relative(AUDIT, abs);
  const name = basename(abs);
  const ext = extname(name).toLowerCase();
  const collection = classifyCollection(rel);
  collectionCounts[collection] = (collectionCounts[collection] || 0) + 1;

  const buf = readFileSync(abs);
  const md5 = createHash('md5').update(buf).digest('hex');
  const sha256 = createHash('sha256').update(buf).digest('hex');
  const bytes = buf.length;
  const parsed = parseTsFilename(name);
  const note = fanNotes.get(name) || fanNotes.get(name.toLowerCase()) || null;

  let blob = blobsByMd5.get(md5);
  if (!blob) {
    blob = { md5, sha256, bytes, count: 0, collections: new Set(), paths: [] };
    blobsByMd5.set(md5, blob);
  }
  blob.count += 1;
  blob.collections.add(collection);
  blob.paths.push(rel);

  filesList.push({
    path: rel,
    name,
    ext,
    collection,
    bytes,
    md5,
    sha256,
    epoch: parsed.epoch,
    iso: parsed.iso,
    stem: parsed.stem,
    ...(note ? { fanNote: note } : {}),
  });
}

// ── 3. Identify canonical TS Server 789-file set ─────────────────────────────
let tsServerFiles = filesList.filter((f) => f.collection === 'sounds-zip');
if (tsServerFiles.length === 0) {
  tsServerFiles = filesList.filter((f) => f.collection === 'flask-icloud');
}

// Build lookup of zipMap rows by zip filename & md5
const zipMappedByFile = new Map();
for (const row of zipMap.files || []) {
  const list = zipMappedByFile.get(row.zip) || [];
  list.push(row.key);
  zipMappedByFile.set(row.zip, list);
}
const zipHeldByFile = new Map();
for (const row of zipMap.held || []) {
  const list = zipHeldByFile.get(row.zip) || [];
  list.push(row);
  zipHeldByFile.set(row.zip, list);
}
const zipCallsByFile = new Map();
for (const row of zipMap.calls || []) {
  const list = zipCallsByFile.get(row.zip) || [];
  list.push(row);
  zipCallsByFile.set(row.zip, list);
}

// Map shipped files (public/assets/audio/...) by md5 -> catalog keys
const shippedByRelPath = new Map();
for (const f of filesList) {
  if (f.path.startsWith('spike/public/')) {
    shippedByRelPath.set(f.path.slice('spike/public/'.length), f);
  }
}

const shippedMd5ToKeys = new Map();
for (const [key, row] of Object.entries(catalog)) {
  if (!row.file) continue;
  const sf = shippedByRelPath.get(row.file);
  if (!sf) continue;
  const arr = shippedMd5ToKeys.get(sf.md5) || [];
  arr.push({ key, file: row.file, origin: row.origin });
  shippedMd5ToKeys.set(sf.md5, arr);
}

// Annotate each TS Server file with its shipping/mapping status
const tsEntries = tsServerFiles.map((f) => {
  const mappedKeys = zipMappedByFile.get(f.name) || [];
  const shippedSameBytes = (shippedMd5ToKeys.get(f.md5) || []).map((x) => x.key);
  const allMappedKeys = [...new Set([...mappedKeys, ...shippedSameBytes])].sort();
  const heldRows = zipHeldByFile.get(f.name) || [];
  const callRows = zipCallsByFile.get(f.name) || [];

  let status = 'unmapped';
  if (allMappedKeys.length > 0) status = 'shipped';
  else if (heldRows.length > 0) status = 'held';
  else if (callRows.length > 0) status = 'reviewed-call';

  return {
    name: f.name,
    path: f.path,
    bytes: f.bytes,
    md5: f.md5,
    sha256: f.sha256,
    epoch: f.epoch,
    iso: f.iso,
    stem: f.stem,
    variants: [...stemVariants(f.stem)],
    status,
    mappedKeys: allMappedKeys,
    ...(heldRows.length ? { heldFor: heldRows.map((r) => ({ key: r.key, why: r.why })) } : {}),
    ...(callRows.length ? { callFor: callRows.map((r) => ({ key: r.key, decision: r.decision, why: r.why })) } : {}),
    ...(f.fanNote ? { fanNote: f.fanNote } : {}),
  };
});

// ── 4. Group TS Server files into chronological upload batches (<= 30 min gap)
const timestamped = tsEntries.filter((e) => e.epoch !== null).sort((a, b) => a.epoch - b.epoch || a.name.localeCompare(b.name));
const untimestamped = tsEntries.filter((e) => e.epoch === null).sort((a, b) => a.name.localeCompare(b.name));

const batches = [];
for (const entry of timestamped) {
  const last = batches[batches.length - 1];
  if (!last || entry.epoch - last.endEpoch > BATCH_GAP_SEC) {
    batches.push({
      id: `B${String(batches.length + 1).padStart(3, '0')}`,
      startEpoch: entry.epoch,
      endEpoch: entry.epoch,
      startIso: entry.iso,
      endIso: entry.iso,
      date: entry.iso.slice(0, 10),
      files: [entry],
    });
  } else {
    last.endEpoch = entry.epoch;
    last.endIso = entry.iso;
    last.files.push(entry);
  }
}

for (const b of batches) {
  b.count = b.files.length;
  b.shippedCount = b.files.filter((f) => f.status === 'shipped').length;
  b.unmappedCount = b.files.filter((f) => f.status !== 'shipped').length;
  b.spanSec = b.endEpoch - b.startEpoch;
}

// ── 5. Build master Key lookup & candidate matching ──────────────────────────
const allKeyNames = new Set([...Object.keys(catalog), ...gsjsCalls.keys()]);
const keyByCompact = new Map(); // compact -> Set<key>
for (const k of allKeyNames) {
  const ck = compactKey(k);
  if (!ck) continue;
  const set = keyByCompact.get(ck) || new Set();
  set.add(k);
  keyByCompact.set(ck, set);
}

// Match every TS Server file against catalog/GSJS keys by stem
const tsCandidatesByKey = new Map(); // key -> array of { name, md5, iso, status, matchType }
for (const entry of tsEntries) {
  const matched = new Map(); // key -> matchType
  for (const v of entry.variants) {
    if (allKeyNames.has(v)) {
      matched.set(v, 'exact-stem');
    } else {
      const ck = compactKey(v);
      const hits = keyByCompact.get(ck);
      if (hits) {
        for (const k of hits) {
          if (!matched.has(k)) matched.set(k, 'compact-stem');
        }
      }
    }
    // Check ITEM_<stem> (e.g. Eat_6.1 -> ITEM_EAT, Drink_2_2 -> ITEM_DRINK, Drop_5_0 -> ITEM_DROP)
    if (allKeyNames.has(`ITEM_${v}`) && !matched.has(`ITEM_${v}`)) {
      matched.set(`ITEM_${v}`, 'item-prefix-stem');
    }
  }
  for (const [k, matchType] of matched) {
    const arr = tsCandidatesByKey.get(k) || [];
    arr.push({
      name: entry.name,
      md5: entry.md5,
      iso: entry.iso,
      status: entry.status,
      mappedKeys: entry.mappedKeys,
      matchType,
      ...(entry.fanNote ? { fanNote: entry.fanNote } : {}),
    });
    tsCandidatesByKey.set(k, arr);
  }
}

// Also build archive.org mapping lookup
const archiveByKey = new Map();
for (const entry of archiveMap.files || []) {
  archiveByKey.set(entry.key, entry);
}

// Assemble master keys table
const masterKeys = {};
for (const key of [...allKeyNames].sort()) {
  const cat = catalog[key] || null;
  const gsjs = gsjsCalls.get(key) || { live: [], commented: [] };
  const sf = cat?.file ? shippedByRelPath.get(cat.file) : null;
  const candidates = (tsCandidatesByKey.get(key) || []).sort((a, b) => (a.iso || '').localeCompare(b.iso || '') || a.name.localeCompare(b.name));
  masterKeys[key] = {
    category: cat?.category || 'gsjs-only',
    origin: cat?.origin || (cat?.alias ? 'alias' : cat?.dead ? 'dead' : 'missing'),
    ...(cat?.alias ? { alias: cat.alias } : {}),
    ...(cat?.file ? { file: cat.file } : {}),
    ...(sf ? { md5: sf.md5, sha256: sf.sha256, bytes: sf.bytes } : {}),
    ...(cat?.zipFile ? { zipFile: cat.zipFile } : {}),
    ...(cat?.archiveFile ? { archiveFile: `${cat.archiveItem}/${cat.archiveFile}` } : {}),
    ...(cat?.url ? { url: cat.url } : {}),
    ...(cat?.moment ? { moment: cat.moment } : {}),
    gsjsLiveCount: gsjs.live.length,
    gsjsLive: gsjs.live.slice(0, 8),
    ...(gsjs.commented.length ? { gsjsCommentedCount: gsjs.commented.length } : {}),
    ...(cat?.sources?.length ? { catalogSources: cat.sources.slice(0, 6) } : {}),
    ...(candidates.length ? { tsCandidates: candidates } : {}),
  };
}

// ── 6. Detect Anomalies ──────────────────────────────────────────────────────

// A. Multi-key same-MD5 collisions (same bytes shipped under 2+ distinct keys)
const multiKeyMd5Collisions = [];
for (const [md5, rows] of shippedMd5ToKeys.entries()) {
  if (rows.length < 2) continue;
  const uniqueFiles = [...new Set(rows.map((r) => r.file))];
  const blob = blobsByMd5.get(md5);
  multiKeyMd5Collisions.push({
    md5,
    sha256: blob?.sha256 || null,
    bytes: blob?.bytes || 0,
    distinctFiles: uniqueFiles.length > 1,
    keys: rows.map((r) => ({ key: r.key, file: r.file, origin: r.origin })).sort((a, b) => a.key.localeCompare(b.key)),
  });
}
multiKeyMd5Collisions.sort((a, b) => Number(b.distinctFiles) - Number(a.distinctFiles) || b.keys.length - a.keys.length || a.keys[0].key.localeCompare(b.keys[0].key));

// B. Archive.org overrides where an unmapped TS Server file exists with a matching stem
const archiveorgOverridesWithTsCandidate = [];
for (const [key, row] of Object.entries(masterKeys)) {
  if (row.origin !== 'archiveorg-sfx') continue;
  const unmappedCandidates = (row.tsCandidates || []).filter((c) => c.status !== 'shipped');
  if (unmappedCandidates.length === 0) continue;
  archiveorgOverridesWithTsCandidate.push({
    key,
    archiveFile: row.archiveFile,
    shippedMd5: row.md5,
    candidates: unmappedCandidates,
    reviewedInMap: unmappedCandidates.every((c) => c.status === 'held' || c.status === 'reviewed-call'),
  });
}
archiveorgOverridesWithTsCandidate.sort((a, b) => Number(a.reviewedInMap) - Number(b.reviewedInMap) || a.key.localeCompare(b.key));

// C. Unmapped TS Server stem matches (unmapped TS Server file whose normalized stem matches a GSJS/catalog key)
const unmappedStemMatches = [];
for (const entry of tsEntries) {
  if (entry.status === 'shipped') continue;
  const hits = [];
  for (const v of entry.variants) {
    if (allKeyNames.has(v)) hits.push({ key: v, matchType: 'exact-stem' });
    else {
      const ck = compactKey(v);
      const set = keyByCompact.get(ck);
      if (set) for (const k of set) hits.push({ key: k, matchType: 'compact-stem' });
    }
    if (allKeyNames.has(`ITEM_${v}`)) hits.push({ key: `ITEM_${v}`, matchType: 'item-prefix-stem' });
  }
  // Deduplicate hits by key
  const uniq = new Map();
  for (const h of hits) if (!uniq.has(h.key)) uniq.set(h.key, h);
  for (const { key, matchType } of uniq.values()) {
    const mk = masterKeys[key];
    unmappedStemMatches.push({
      tsFile: entry.name,
      iso: entry.iso,
      md5: entry.md5,
      bytes: entry.bytes,
      tsStatus: entry.status,
      key,
      matchType,
      keyOrigin: mk.origin,
      keyAlias: mk.alias || null,
      keyFile: mk.file || null,
      keyZipFile: mk.zipFile || null,
      gsjsLiveCount: mk.gsjsLiveCount,
      ...(entry.fanNote ? { fanNote: entry.fanNote } : {}),
    });
  }
}
unmappedStemMatches.sort((a, b) => {
  const rank = (x) => (x.keyOrigin === 'missing' ? 0 : x.keyOrigin === 'alias' ? 1 : x.keyOrigin === 'archiveorg-sfx' ? 2 : 3);
  return rank(a) - rank(b) || Number(a.tsStatus !== 'unmapped') - Number(b.tsStatus !== 'unmapped') || a.key.localeCompare(b.key) || a.tsFile.localeCompare(b.tsFile);
});

// ── 7. Summary stats ─────────────────────────────────────────────────────────
const unmappedTsFiles = tsEntries.filter((e) => e.status !== 'shipped');
const unmappedTsWithNotes = unmappedTsFiles.filter((e) => e.fanNote).sort((a, b) => (a.iso || '9999').localeCompare(b.iso || '9999') || a.name.localeCompare(b.name));

const summary = {
  generatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
  generator: 'spike/tools/sound/build-sound-index.mjs',
  totalAudioFilesScanned: filesList.length,
  uniqueAudioBlobsByMd5: blobsByMd5.size,
  collections: collectionCounts,
  fanNotesLoaded: Math.floor(fanNotes.size / 2),
  catalogKeysTotal: Object.keys(catalog).length,
  gsjsAnnounceKeysTotal: gsjsCalls.size,
  masterKeysTotal: Object.keys(masterKeys).length,
  tsServerTotal: tsEntries.length,
  tsServerTimestamped: timestamped.length,
  tsServerUntimestamped: untimestamped.length,
  tsServerShipped: tsEntries.filter((e) => e.status === 'shipped').length,
  tsServerHeld: tsEntries.filter((e) => e.status === 'held').length,
  tsServerReviewedCall: tsEntries.filter((e) => e.status === 'reviewed-call').length,
  tsServerUnmapped: tsEntries.filter((e) => e.status === 'unmapped').length,
  tsServerBatches: batches.length,
  anomalies: {
    multiKeyMd5Collisions: multiKeyMd5Collisions.length,
    multiKeyMd5DistinctFileCollisions: multiKeyMd5Collisions.filter((c) => c.distinctFiles).length,
    archiveorgOverridesWithTsCandidate: archiveorgOverridesWithTsCandidate.length,
    archiveorgOverridesUnreviewed: archiveorgOverridesWithTsCandidate.filter((a) => !a.reviewedInMap).length,
    unmappedStemMatchesTotal: unmappedStemMatches.length,
    unmappedStemMatchesToMissingOrAlias: unmappedStemMatches.filter((m) => (m.keyOrigin === 'missing' || m.keyOrigin === 'alias') && m.tsStatus === 'unmapped').length,
  },
};

// ── 8. Write research/sound-index.json ───────────────────────────────────────
const blobsOut = {};
for (const [md5, b] of [...blobsByMd5.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  blobsOut[md5] = {
    sha256: b.sha256,
    bytes: b.bytes,
    collections: [...b.collections].sort(),
    paths: b.paths,
  };
}

const indexJson = {
  summary,
  anomalies: {
    multiKeyMd5Collisions,
    archiveorgOverridesWithTsCandidate,
    unmappedStemMatches,
  },
  keys: masterKeys,
  tsBatches: batches.map((b) => ({
    id: b.id,
    date: b.date,
    startIso: b.startIso,
    endIso: b.endIso,
    spanSec: b.spanSec,
    count: b.count,
    shippedCount: b.shippedCount,
    unmappedCount: b.unmappedCount,
    files: b.files.map((f) => ({
      name: f.name,
      iso: f.iso,
      bytes: f.bytes,
      md5: f.md5,
      status: f.status,
      mappedKeys: f.mappedKeys,
      ...(f.fanNote ? { fanNote: f.fanNote } : {}),
    })),
  })),
  tsUntimestamped: untimestamped.map((f) => ({
    name: f.name,
    bytes: f.bytes,
    md5: f.md5,
    status: f.status,
    mappedKeys: f.mappedKeys,
    ...(f.fanNote ? { fanNote: f.fanNote } : {}),
  })),
  blobs: blobsOut,
};

writeFileSync(OUT_JSON, `${JSON.stringify(indexJson, null, 1)}\n`);

// ── 9. Write research/SOUND_INDEX.md ─────────────────────────────────────────
const md = [];
md.push('# Glitch Master Sound Reference Index');
md.push('');
md.push(`> Auto-generated by \`spike/tools/sound/build-sound-index.mjs\` on \`${summary.generatedAt}\`. Machine-searchable companion: \`research/sound-index.json\`.`);
md.push('');

// Section 1: Summary
md.push('## 1. Summary & Corpus Inventory');
md.push('');
md.push('| Metric | Count |');
md.push('| --- | ---: |');
md.push(`| Total audio files scanned | ${summary.totalAudioFilesScanned} |`);
md.push(`| Unique audio blobs (by MD5) | ${summary.uniqueAudioBlobsByMd5} |`);
md.push(`| Master sound keys (catalog + GSJS) | ${summary.masterKeysTotal} |`);
md.push(`| Catalog keys (\`sound-keys.json\`) | ${summary.catalogKeysTotal} |`);
md.push(`| GSJS \`announce_sound*\` literal keys | ${summary.gsjsAnnounceKeysTotal} |`);
md.push(`| TS Server files (\`Sounds.zip\`) | ${summary.tsServerTotal} (${summary.tsServerTimestamped} timestamped, ${summary.tsServerUntimestamped} untimestamped) |`);
md.push(`| TS Server shipped (mapped or byte-identical) | ${summary.tsServerShipped} |`);
md.push(`| TS Server held / reviewed call | ${summary.tsServerHeld} held / ${summary.tsServerReviewedCall} call |`);
md.push(`| TS Server unmapped | ${summary.tsServerUnmapped} |`);
md.push(`| Chronological TS Server upload batches (<=30 min gap) | ${summary.tsServerBatches} |`);
md.push(`| Fan notes loaded (\`Glitch Known Sound Files.csv\`) | ${summary.fanNotesLoaded} |`);
md.push('');
md.push('### Collections Scanned');
md.push('');
md.push('| Collection | Files |');
md.push('| --- | ---: |');
for (const [col, cnt] of Object.entries(collectionCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
  md.push(`| \`${col}\` | ${cnt} |`);
}
md.push('');

// Section 2: Anomalies Queue
md.push('## 2. Anomalies Queue');
md.push('');
md.push(`- **Multi-key same-MD5 collisions:** ${summary.anomalies.multiKeyMd5Collisions} total (${summary.anomalies.multiKeyMd5DistinctFileCollisions} across distinct shipped files)`);
md.push(`- **Archive.org overrides with unmapped TS Server stem matches:** ${summary.anomalies.archiveorgOverridesWithTsCandidate} total (${summary.anomalies.archiveorgOverridesUnreviewed} not yet reviewed in \`sounds-zip-map.json\`)`);
md.push(`- **Unmapped TS Server stem matches:** ${summary.anomalies.unmappedStemMatchesTotal} total (${summary.anomalies.unmappedStemMatchesToMissingOrAlias} unreviewed matches to missing/aliased keys)`);
md.push('');

md.push('### 2A. Multi-Key Same-MD5 Collisions');
md.push('');
if (multiKeyMd5Collisions.length === 0) {
  md.push('_None._');
} else {
  md.push('| MD5 | Bytes | Distinct Files? | Keys & Shipped Paths |');
  md.push('| --- | ---: | :---: | --- |');
  for (const c of multiKeyMd5Collisions) {
    const list = c.keys.map((k) => `\`${k.key}\` (${k.origin}, \`${k.file}\`)`).join('; ');
    md.push(`| \`${c.md5.slice(0, 12)}\` | ${c.bytes} | ${c.distinctFiles ? 'YES' : 'shared path'} | ${mdEscape(list)} |`);
  }
}
md.push('');

md.push('### 2B. Archive.org Overrides With Unmapped TS Server Stem Matches');
md.push('');
if (archiveorgOverridesWithTsCandidate.length === 0) {
  md.push('_None._');
} else {
  md.push('| Key | Shipped Archive.org File | Reviewed? | Unmapped TS Server Candidates |');
  md.push('| --- | --- | :---: | --- |');
  for (const a of archiveorgOverridesWithTsCandidate) {
    const cands = a.candidates.map((c) => `\`${c.name}\` (${c.iso ? c.iso.slice(0, 10) : 'no-ts'}, ${c.status}, ${c.matchType}${c.fanNote ? `; note: ${c.fanNote}` : ''})`).join('; ');
    md.push(`| \`${a.key}\` | \`${mdEscape(a.archiveFile)}\` | ${a.reviewedInMap ? 'yes' : 'NO'} | ${mdEscape(cands)} |`);
  }
}
md.push('');

md.push('### 2C. Unmapped TS Server Stem Matches to GSJS / Catalog Keys');
md.push('');
if (unmappedStemMatches.length === 0) {
  md.push('_None._');
} else {
  md.push('| Key | Key Origin | TS Server File | Upload Date | TS Status | Match | Current Shipped / Alias | Fan Note |');
  md.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const m of unmappedStemMatches) {
    const cur = m.keyFile ? `\`${m.keyFile}\`` : m.keyAlias ? `alias -> \`${m.keyAlias}\`` : '_none_';
    md.push(`| \`${m.key}\` | ${m.keyOrigin} | \`${mdEscape(m.tsFile)}\` | ${m.iso ? m.iso.slice(0, 10) : '-'} | ${m.tsStatus} | ${m.matchType} | ${cur} | ${mdEscape(m.fanNote || '')} |`);
  }
}
md.push('');

// Section 3: Master Key Table
md.push('## 3. Key -> GSJS -> Shipped -> TS Server Candidates');
md.push('');
md.push('| Key | Category | Origin | Shipped File / Alias | GSJS / Call Sites | TS Server Candidates |');
md.push('| --- | --- | --- | --- | --- | --- |');
for (const [key, row] of Object.entries(masterKeys)) {
  const shipped = row.file ? `\`${row.file}\`` : row.alias ? `alias -> \`${row.alias}\`` : '_none_';
  const sites = row.gsjsLive.length
    ? row.gsjsLive.slice(0, 3).map((s) => `\`${s}\``).join(', ') + (row.gsjsLiveCount > 3 ? ` (+${row.gsjsLiveCount - 3})` : '')
    : (row.catalogSources || []).slice(0, 2).map((s) => `\`${s}\``).join(', ');
  const cands = (row.tsCandidates || []).map((c) => `\`${c.name}\` (${c.status})`).join(', ');
  md.push(`| \`${key}\` | ${row.category} | ${row.origin} | ${mdEscape(shipped)} | ${mdEscape(sites)} | ${mdEscape(cands)} |`);
}
md.push('');

// Section 4: Chronological TS Server Upload Batches
md.push('## 4. Chronological TS Server Upload Batches (<=30 min clusters)');
md.push('');
for (const b of batches) {
  const spanLabel = b.spanSec === 0 ? 'single timestamp' : `${Math.round(b.spanSec / 60)}m span`;
  md.push(`### ${b.id} - ${b.date} (${b.startIso.slice(11, 19)}..${b.endIso.slice(11, 19)} UTC, ${b.count} files, ${b.shippedCount} shipped, ${spanLabel})`);
  md.push('');
  md.push('| Time (UTC) | TS Server File | Bytes | Status | Mapped Key(s) | Fan Note |');
  md.push('| --- | --- | ---: | --- | --- | --- |');
  for (const f of b.files) {
    const keysStr = f.mappedKeys.length ? f.mappedKeys.map((k) => `\`${k}\``).join(', ') : (f.heldFor ? `held: ${f.heldFor.map((h) => `\`${h.key}\``).join(', ')}` : f.callFor ? `call: ${f.callFor.map((c) => `\`${c.key}\``).join(', ')}` : '');
    md.push(`| ${f.iso.slice(11, 19)} | \`${mdEscape(f.name)}\` | ${f.bytes} | ${f.status} | ${mdEscape(keysStr)} | ${mdEscape(f.fanNote || '')} |`);
  }
  md.push('');
}

if (untimestamped.length > 0) {
  md.push(`### Untimestamped TS Server Files (${untimestamped.length} files)`);
  md.push('');
  md.push('| TS Server File | Bytes | Status | Mapped Key(s) | Fan Note |');
  md.push('| --- | ---: | --- | --- | --- |');
  for (const f of untimestamped) {
    const keysStr = f.mappedKeys.length ? f.mappedKeys.map((k) => `\`${k}\``).join(', ') : '';
    md.push(`| \`${mdEscape(f.name)}\` | ${f.bytes} | ${f.status} | ${mdEscape(keysStr)} | ${mdEscape(f.fanNote || '')} |`);
  }
  md.push('');
}

// Section 5: Unmapped TS Server Files with Fan Notes
md.push('## 5. Unmapped TS Server Files With Fan Notes');
md.push('');
md.push(`Total unmapped/held/call TS Server files with fan notes: **${unmappedTsWithNotes.length}** (out of ${unmappedTsFiles.length} non-shipped TS Server files).`);
md.push('');
md.push('| Upload Date | TS Server File | Bytes | Status | Fan Note |');
md.push('| --- | --- | ---: | --- | --- |');
for (const f of unmappedTsWithNotes) {
  md.push(`| ${f.iso ? f.iso.slice(0, 10) : '-'} | \`${mdEscape(f.name)}\` | ${f.bytes} | ${f.status} | ${mdEscape(f.fanNote)} |`);
}
md.push('');

writeFileSync(OUT_MD, md.join('\n'));

const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
console.log(`Built sound index in ${elapsed}s:`);
console.log(JSON.stringify(summary, null, 2));
console.log(`Wrote ${OUT_JSON} (${statSync(OUT_JSON).size} bytes)`);
console.log(`Wrote ${OUT_MD} (${statSync(OUT_MD).size} bytes)`);
