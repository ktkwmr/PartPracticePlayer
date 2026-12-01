// Parts for practice: turns a score (as read by homr, or a MusicXML file) into a list of parts
// a singer can choose from, one <part> each in the MusicXML.
//
//   mergeFragments(xmls)   pages (and, for a page whose systems have different numbers of staves,
//                          each group of systems: engine/python/smp_omr.py) -> one score. The parts of
//                          each fragment are matched to the parts of the fragment with the most parts
//                          (a grand staff to a grand staff, the other staves in order by range); a
//                          part missing from a fragment gets whole-measure rests there.
//   splitParts(xml, opts)  the score -> { xml, parts: [{ name, role }] }, one practice part per <part>:
//                            - a staff shared by two voices (SA / TB, hymn style) becomes two parts:
//                              by <voice> where the voices are written separately, otherwise the top
//                              note of a chord goes to the upper part and the others to the lower;
//                              a single note goes to both (both voices sing it)
//                            - a grand staff next to other parts is one "accompaniment" part
//                            - a grand staff on its own (piano music) becomes right hand / left hand
//                          When a part has to be split, the notes are written again with score-model.mjs
//                          (buildXml): lyrics, slurs, dynamics and articulations are not kept. When every
//                          part is used as it is, the score is kept and only the part names are set.
//   partList(xml)          [{ id, name, staves }] of a score
//   renamePart(xml, i, name)
//
// role: "voice" (sung), "accompaniment" (the piano part of a choral score), "instrument"
import { parseScore, buildXml, newId } from "./score-model.mjs";

const kids = (el, name) => Array.from(el.children).filter((c) => c.localName === name);
const text = (el, sel) => { const x = el && el.querySelector(sel); return x ? x.textContent.trim() : null; };
const STEP_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const parse = (xml) => new DOMParser().parseFromString(xml, "application/xml");
const serialize = (doc) => new XMLSerializer().serializeToString(doc);

// The engine writes the groups of systems of one page as several scores, separated by this
export const FRAGMENT_MARK = "<!--ppp-fragment-->";
export const splitFragments = (text) => String(text).split(FRAGMENT_MARK).map((s) => s.trim()).filter(Boolean);

// ---------- Names ----------
const NAMES = {
  en: { S: "Soprano", Mz: "Mezzo-soprano", A: "Alto", T: "Tenor", Bar: "Baritone", B: "Bass", W: "Women", M: "Men", mel: "Melody", acc: "Accompaniment", rh: "Right hand", lh: "Left hand", part: "Part {n}" },
  ja: { S: "ソプラノ", Mz: "メゾソプラノ", A: "アルト", T: "テノール", Bar: "バリトン", B: "バス", W: "女声", M: "男声", mel: "メロディー", acc: "伴奏", rh: "右手", lh: "左手", part: "パート{n}" },
};
// Part names written on the score, normalized (lower case, no spaces, dots, numbers or separators)
const norm = (s) => String(s || "").toLowerCase().normalize("NFKC").replace(/[\s.・\/&,，、＆+\-–_()（）0-9]+/g, "");
const SINGLE = [
  ["S", /^(s|sop|sopr|soprano|sopran|soprani|sopranos|ソプラノ|ソプ)$/],
  ["Mz", /^(mz|ms|mezzo|mezzosoprano|メゾ|メゾソプラノ)$/],
  ["A", /^(a|alt|alto|altos|contralto|アルト)$/],
  ["T", /^(t|ten|tenor|tenore|tenors|テノール|テナー)$/],
  ["Bar", /^(bar|bari|baritone|baritono|バリトン)$/],
  ["B", /^(b|bs|bass|basso|basses|bassi|バス|ベース)$/],
];
const PAIRS = [
  [["S", "A"], /^(sa|sopranoalto|sopalt|women|womens|womensvoices|female|treble|upper|女声|女声合唱|ソプラノアルト)$/],
  [["T", "B"], /^(tb|tenorbass|tenbass|men|mens|mensvoices|male|lower|男声|男声合唱|テノールバス)$/],
];
const PIANO = /^(piano|pianoforte|pf|pno|klavier|keyboard|kbd|organ|ピアノ|オルガン|伴奏|accompaniment|acc|accomp)$/;
const CHOIR = /^(choir|chorus|satb|mixedchoir|hymn|合唱|混声|混声合唱|混声四部|聖歌隊|chor|coro)$/;
// What homr calls every single staff and every grand staff: not a name read from the score
const GENERIC = /^(voice|piano|part|staff|music|)$/;

export function nameKind(name) {
  const n = norm(name);
  for (const [k, re] of SINGLE) if (re.test(n)) return { single: k };
  for (const [ks, re] of PAIRS) if (re.test(n)) return { pair: ks };
  if (CHOIR.test(n)) return { choir: true };
  if (PIANO.test(n)) return { piano: true };
  if (GENERIC.test(n)) return { generic: true };
  return { other: true };
}
// One voice from its average pitch (MIDI)
function byRange(mean) { return mean >= 66 ? "S" : mean >= 59 ? "A" : mean >= 52 ? "T" : "B"; }

// ---------- Notes of a <part>: average pitch, used to match and name parts ----------
function pitchOf(n) {
  const step = text(n, "pitch step");
  if (!step) return null;
  return (+(text(n, "pitch octave")) + 1) * 12 + STEP_PC[step] + Math.round(+(text(n, "pitch alter") || 0));
}
function partStats(partEl) {
  let staves = 1, sum = 0, count = 0;
  partEl.querySelectorAll("attributes staves").forEach((x) => { staves = Math.max(staves, +x.textContent || 1); });
  partEl.querySelectorAll("note").forEach((n) => { const p = pitchOf(n); if (p != null) { sum += p; count++; } });
  return { staves, mean: count ? sum / count : null, count };
}

// Length of a measure in its divisions (the furthest point any note or forward reaches)
function measureLength(m) {
  let pos = 0, max = 0, last = 0;
  for (const el of Array.from(m.children)) {
    const name = el.localName;
    if (name === "backup") pos -= +(text(el, "duration") || 0);
    else if (name === "forward") { pos += +(text(el, "duration") || 0); max = Math.max(max, pos); }
    else if (name === "note") {
      if (el.querySelector("grace")) continue;
      const d = +(text(el, "duration") || 0);
      if (el.querySelector("chord")) { max = Math.max(max, last + d); continue; }
      last = pos; pos += d; max = Math.max(max, pos);
    }
  }
  return max;
}
function divisionsBefore(partEl, index) {
  let d = 1;
  kids(partEl, "measure").slice(0, index + 1).forEach((m) => { m.querySelectorAll("attributes divisions").forEach((x) => { d = +x.textContent || d; }); });
  return d;
}

// Order-preserving match of k parts into n slots (k <= n), cheapest in type and range
function matchParts(frag, ref) {
  const k = frag.length, n = ref.length;
  const cost = (a, b) => (a.staves !== b.staves ? 1000 : a.mean == null || b.mean == null ? 6 : Math.abs(a.mean - b.mean));
  // best[i][j]: the first i parts in the first j slots
  const best = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(Infinity));
  const from = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(null));
  for (let j = 0; j <= n; j++) best[0][j] = 0;
  for (let i = 1; i <= k; i++) {
    for (let j = i; j <= n; j++) {
      const skip = best[i][j - 1], take = best[i - 1][j - 1] + cost(frag[i - 1], ref[j - 1]);
      if (take <= skip) { best[i][j] = take; from[i][j] = "take"; } else { best[i][j] = skip; from[i][j] = "skip"; }
    }
  }
  const map = new Array(k);
  for (let i = k, j = n; i > 0; j--) { if (from[i][j] === "take") { map[i - 1] = j - 1; i--; } }
  return map; // fragment part -> slot
}

export function mergeFragments(xmls) {
  const docs = xmls.map(parse);
  const partsOf = (d) => Array.from(d.querySelectorAll("score-partwise > part"));
  const stats = docs.map((d) => partsOf(d).map(partStats));
  let refIndex = 0;
  stats.forEach((s, i) => { if (s.length > stats[refIndex].length) refIndex = i; });
  if (docs.length === 1) return xmls[0];
  const ref = docs[refIndex], refParts = partsOf(ref), refStats = stats[refIndex];
  // The slots' own measures are collected first, then written into the reference score
  const slotMeasures = refParts.map(() => []);
  const firstAttrs = refParts.map((p) => { const m = kids(p, "measure")[0]; const a = m && kids(m, "attributes")[0]; return a ? a.cloneNode(true) : null; });
  let number = 0;
  docs.forEach((d, di) => {
    const parts = partsOf(d), map = di === refIndex ? parts.map((_, i) => i) : matchParts(stats[di], refStats);
    const count = parts.length ? kids(parts[0], "measure").length : 0;
    const slotOf = new Array(refParts.length).fill(-1);
    map.forEach((slot, i) => { if (slot != null) slotOf[slot] = i; });
    for (let k = 0; k < count; k++) {
      // The length of this measure, and the divisions it is counted in, from the fragment's parts
      let len = 0, div = 1;
      parts.forEach((p) => { const m = kids(p, "measure")[k]; if (!m) return; const dv = divisionsBefore(p, k), l = measureLength(m); if (l / dv > len / div) { len = l; div = dv; } });
      refParts.forEach((_, slot) => {
        const src = slotOf[slot] >= 0 ? kids(parts[slotOf[slot]], "measure")[k] : null;
        let m;
        if (src) m = ref.importNode(src, true);
        else {
          // Not in this fragment: whole-measure rests (with the slot's attributes when it is its first measure)
          m = ref.createElement("measure");
          const first = slotMeasures[slot].length === 0 && firstAttrs[slot];
          const refDiv = first ? +(text(firstAttrs[slot], "divisions") || div) : null;
          let xml = "";
          const dur = Math.max(1, Math.round(first ? len * refDiv / div : len));
          if (!first) xml += `<attributes><divisions>${div}</divisions></attributes>`;
          const staves = refStats[slot].staves;
          for (let s = 1; s <= staves; s++) {
            if (s > 1) xml += `<backup><duration>${dur}</duration></backup>`;
            xml += `<note><rest measure="yes"/><duration>${dur}</duration><voice>${(s - 1) * 4 + 1}</voice>${staves > 1 ? `<staff>${s}</staff>` : ""}</note>`;
          }
          m.innerHTML = xml;
          if (first) m.insertBefore(firstAttrs[slot].cloneNode(true), m.firstChild);
        }
        m.setAttribute("number", String(number + k + 1));
        // Each fragment starts a new system
        if (k === 0 && number > 0) {
          const pr = kids(m, "print")[0] || ref.createElement("print");
          pr.setAttribute("new-system", "yes");
          if (!pr.parentNode) m.insertBefore(pr, m.firstChild);
        }
        slotMeasures[slot].push(m);
      });
    }
    number += count;
  });
  refParts.forEach((p, slot) => {
    kids(p, "measure").forEach((m) => m.remove());
    slotMeasures[slot].forEach((m) => p.appendChild(m));
  });
  return serialize(ref);
}

// ---------- Splitting into practice parts ----------
// How a source staff is used: "all" (as it is), or the "upper" / "lower" of two voices
function splitStaff(notes, measures) {
  const upper = [], lower = [];
  // Notes per measure
  const byMeasure = new Map();
  let mi = 0;
  const sorted = notes.slice().sort((a, b) => a.start - b.start);
  for (const n of sorted) {
    while (mi + 1 < measures.length && measures[mi + 1].start <= n.start) mi++;
    if (!byMeasure.has(mi)) byMeasure.set(mi, []);
    byMeasure.get(mi).push(n);
  }
  // The two lines, followed through the staff: when each is free again, and its last pitch
  const line = { up: { free: 0, last: null, out: upper }, lo: { free: 0, last: null, out: lower } };
  const put = (l, n) => { l.out.push(n); l.free = Math.max(l.free, n.start + n.dur); l.last = n.midi; };
  for (const [m, ns] of byMeasure) {
    const voices = new Set(ns.map((n) => n.voice || 1));
    // Notes that overlap without starting together cannot be one voice: two lines, even when the reader
    // wrote them as one (it does when it misses a note of the other voice)
    const overlapping = ns.some((a) => ns.some((b) => b.start > a.start + 1e-6 && b.start < a.start + a.dur - 1e-6));
    const twoLines = voices.size >= 2 || overlapping;
    for (const group of chordsOf(ns).sort((a, b) => a[0].start - b[0].start)) {
      if (group.length > 1) {
        // A chord: the top note is the upper part's, the others the lower part's
        put(line.up, group[0]);
        group.slice(1).forEach((n) => put(line.lo, n));
        continue;
      }
      const n = group[0];
      if (!twoLines) {
        // One voice with chords (hymn style): a single note on one stem is sung by both
        put(line.up, n); put(line.lo, n);
        continue;
      }
      // Written as separate voices: the reader does not always put a note in the right voice (the soprano's
      // eighth note after a dotted quarter came in the alto's voice), so follow the lines: the note goes to the
      // line that is free when it starts, or when both are (or neither is), to the one nearest in pitch
      const upFree = line.up.free <= n.start + 1e-6, loFree = line.lo.free <= n.start + 1e-6;
      // The last note of the measure, running to the bar line, with both lines free: one note on one stem
      // that both sing (the final F of "sweetly singing o'er the plains")
      const barEnd = measures[m].start + measures[m].len;
      if (upFree && loFree && n.start + n.dur >= barEnd - 1e-6 && !ns.some((x) => x !== n && x.start >= n.start)) { put(line.up, n); put(line.lo, n); continue; }
      let to;
      if (upFree !== loFree) to = upFree ? line.up : line.lo;
      else if (line.up.last == null || line.lo.last == null) to = line.up.last == null && line.lo.last == null ? line.up : line.up.last == null ? line.lo : line.up;
      else to = Math.abs(n.midi - line.up.last) <= Math.abs(n.midi - line.lo.last) ? line.up : line.lo;
      put(to, n);
    }
  }
  return { upper: closeGaps(upper, measures), lower: closeGaps(lower, measures) };
}

// A line that runs past the bar line and has a gap earlier in the measure: the reader placed its last notes
// late (they start after the gap). Move the notes after the last gap earlier, by as much as they run over
function closeGaps(line, measures) {
  const out = line.map((n) => ({ ...n }));
  let mi = 0;
  const byMeasure = new Map();
  for (const n of out.slice().sort((a, b) => a.start - b.start)) {
    while (mi + 1 < measures.length && measures[mi + 1].start <= n.start) mi++;
    if (!byMeasure.has(mi)) byMeasure.set(mi, []);
    byMeasure.get(mi).push(n);
  }
  // A note held over the barline from an earlier measure (homr writes a half note tied to the next measure as one
  // long note) fills the start of the measure: that is not a gap ("Angels We Have Heard on High", tenor, m. 9–11)
  let carried = -Infinity;
  for (const [i, ns] of [...byMeasure].sort((a, b) => a[0] - b[0])) {
    const m = measures[i], end = m.start + m.len;
    const over = Math.max(...ns.map((n) => n.start + n.dur)) - end;
    // The last gap: a start after which nothing sounded since the line's previous note ended
    let reach = Math.max(m.start, carried), gapAt = -1, gap = 0;
    for (const n of ns) {
      if (n.start > reach) { gapAt = n.start; gap = n.start - reach; }
      reach = Math.max(reach, n.start + n.dur);
    }
    if (over > 0 && gapAt >= 0) {
      const shift = Math.min(gap, over);
      for (const n of ns) if (n.start >= gapAt) n.start -= shift;
    }
    carried = Math.max(carried, ...ns.map((n) => n.start + n.dur));
  }
  return out;
}
// The notes of a sung line with octave slips put right, or null when there are none (see splitParts)
export function fixOctaveSlips(notes) {
  const groups = chordsOf(notes.slice().sort((a, b) => a.start - b.start));
  let changed = false;
  const out = notes.map((n) => ({ ...n }));
  const byId = new Map(notes.map((n, i) => [n, out[i]]));
  for (let i = 1; i + 1 < groups.length; i++) {
    if (groups[i - 1].length !== 1 || groups[i].length !== 1 || groups[i + 1].length !== 1) continue;
    const prev = byId.get(groups[i - 1][0]).midi, n = byId.get(groups[i][0]), next = groups[i + 1][0].midi;
    const up = n.midi - prev, down = n.midi - next;
    if (Math.sign(up) !== Math.sign(down) || Math.abs(up) < 8 || Math.abs(down) < 8) continue;
    if (Math.abs(up) === 12 && Math.abs(down) === 12) continue; // an octave leap there and back
    const m = n.midi - 12 * Math.sign(up);
    if (Math.abs(m - prev) > 7 || Math.abs(m - next) > 7) continue;
    n.midi = m; changed = true;
  }
  return changed ? out : null;
}
// Notes that start together, highest first
function chordsOf(list) {
  const groups = new Map();
  list.forEach((n) => { if (!groups.has(n.start)) groups.set(n.start, []); groups.get(n.start).push(n); });
  return [...groups.values()].map((g) => g.sort((a, b) => b.midi - a.midi));
}
// A grand staff that looks like four voices: two notes at a time on each staff (rarely more), in
// singing ranges, mostly in the same rhythm on both staves
function hymnLike(staves) {
  const [hi, lo] = staves;
  if (hi.length < 8 || lo.length < 8) return false;
  const starts = (ns) => { const m = new Map(); ns.forEach((n) => m.set(n.start, (m.get(n.start) || 0) + 1)); return m; };
  const a = starts(hi), b = starts(lo);
  const twoAtATime = (m, ns) => {
    const counts = [...m.values()];
    const voices = new Set(ns.map((n) => n.voice || 1)).size;
    return counts.filter((c) => c > 2).length <= counts.length * 0.1 && (voices >= 2 || counts.filter((c) => c === 2).length >= counts.length * 0.5);
  };
  const range = (ns, lo2, hi2) => ns.every((n) => n.midi >= lo2 && n.midi <= hi2);
  const shared = [...a.keys()].filter((k) => b.has(k)).length / Math.max(a.size, b.size);
  return twoAtATime(a, hi) && twoAtATime(b, lo) && range(hi, 53, 84) && range(lo, 36, 69) && shared >= 0.5;
}

// Could a choir sing this staff? At most two notes at a time (rarely more) and in singing ranges. homr
// reads the bracketed choir staves of a choral score (S.A. and T. …) as a two-staff part, like a piano
function vocalStaff(ns) {
  if (ns.length < 4) return false;
  const starts = new Map();
  ns.forEach((n) => starts.set(n.start, (starts.get(n.start) || 0) + 1));
  const counts = [...starts.values()];
  return counts.filter((c) => c > 2).length <= counts.length * 0.1 && ns.every((n) => n.midi >= 38 && n.midi <= 84);
}

// Does this staff hold two voices? Two written voices, or chords on most of its notes
function hasTwoVoices(notes) {
  if (notes.length < 4) return false;
  const counts = new Map();
  notes.forEach((n) => counts.set(n.voice || 1, (counts.get(n.voice || 1) || 0) + 1));
  const sizes = [...counts.values()].sort((a, b) => b - a);
  const written = sizes.length >= 2 && sizes[1] >= notes.length * 0.15;
  const starts = new Map();
  notes.forEach((n) => starts.set(n.start, (starts.get(n.start) || 0) + 1));
  // Chords on a good part of the notes: two voices on one stem. (A divisi in a staff of its own looks the
  // same, so splitParts does not use this when every voice has a staff of its own)
  const chordy = [...starts.values()].filter((c) => c >= 2).length >= starts.size * 0.3;
  return { written, chordy };
}

export function splitParts(xml, opts = {}) {
  const lang = opts.lang === "ja" ? "ja" : "en";
  const N = NAMES[lang];
  const doc = parse(xml);
  const partEls = Array.from(doc.querySelectorAll("score-partwise > part"));
  const model = parseScore(xml);
  const srcNames = partEls.map((p) => {
    const sp = doc.querySelector(`score-part[id="${p.getAttribute("id")}"]`);
    return (sp && (text(sp, "part-name") || text(sp, "part-abbreviation"))) || "";
  });
  const notesOf = (track) => model.notes.filter((n) => n.track === track);
  const mean = (ns) => (ns.length ? ns.reduce((s, n) => s + n.midi, 0) / ns.length : null);
  const grand = model.parts.map((p) => p.staves >= 2);
  const fromOmr = !!opts.fromOmr;
  // Two-staff parts that are choir staves, not a piano: with several two-staff parts, every one but the
  // lowest (the piano of a choral score is at the bottom) whose staves a choir could sing. homr names
  // every two-staff part "Piano", so that name counts only in a MusicXML file
  const grandParts = model.parts.map((_, i) => i).filter((i) => grand[i]);
  const vocalGrand = new Set(grandParts.filter((p, k) => k < grandParts.length - 1
    && !(nameKind(srcNames[p]).piano && !fromOmr)
    && model.tracks.every((tr, i) => tr.part !== p || vocalStaff(notesOf(i)))));
  const singles = model.parts.filter((p, i) => !grand[i]).length + vocalGrand.size;
  const singleStaves = model.parts.reduce((s, p, i) => s + (grand[i] && !vocalGrand.has(i) ? 0 : grand[i] ? p.staves : 1), 0);

  // The practice parts: { tracks: [{ src (track), notes }], clefs, role, kind, srcName, mean }
  const out = [];
  model.parts.forEach((part, p) => {
    const tracks = model.tracks.map((tr, i) => ({ ...tr, i })).filter((tr) => tr.part === p);
    const kind = nameKind(srcNames[p]);
    if (grand[p] && !vocalGrand.has(p)) {
      const all = tracks.flatMap((tr) => notesOf(tr.i));
      if (singles === 0 && model.parts.length === 1 && tracks.length === 2 && (kind.choir || hymnLike(tracks.map((tr) => notesOf(tr.i))))) {
        // A hymn-style choral score (soprano and alto on the upper staff, tenor and bass on the lower):
        // four voice parts
        tracks.forEach((tr) => {
          const { upper, lower } = splitStaff(notesOf(tr.i), model.measures), clefs = { 1: part.clefs[tr.staff] || (tr.staff === 1 ? { sign: "G", line: 2 } : { sign: "F", line: 4 }) };
          out.push({ tracks: [{ notes: upper }], clefs, role: "voice", voicePos: "upper", srcName: "", mean: mean(upper) });
          out.push({ tracks: [{ notes: lower }], clefs, role: "voice", voicePos: "lower", srcName: "", mean: mean(lower) });
        });
      } else if (singles === 0 && model.parts.length === 1) {
        // Piano music: one part per hand
        tracks.forEach((tr, k) => out.push({ tracks: [{ notes: notesOf(tr.i) }], clefs: { 1: part.clefs[tr.staff] || (tr.staff === 1 ? { sign: "G", line: 2 } : { sign: "F", line: 4 }) }, role: "instrument", hand: k === 0 ? "rh" : k === 1 ? "lh" : null, srcName: srcNames[p], mean: mean(notesOf(tr.i)) }));
      } else {
        out.push({ whole: p, tracks: tracks.map((tr) => ({ notes: notesOf(tr.i) })), clefs: part.clefs, staves: tracks.length, role: singles > 0 && !kind.single && !kind.pair ? "accompaniment" : kind.other ? "instrument" : "voice", srcName: srcNames[p], mean: mean(all) });
      }
      return;
    }
    // Choir staves read as one two-staff part: each staff on its own, and homr's "Piano" is no name
    const srcName = vocalGrand.has(p) && fromOmr ? "" : srcNames[p];
    tracks.forEach((tr) => {
      const ns = notesOf(tr.i), clefs = { 1: part.clefs[tr.staff] || (tr.staff === 2 ? { sign: "F", line: 4 } : { sign: "G", line: 2 }) };
      const voiceRole = fromOmr || vocalGrand.has(p) || kind.single || kind.pair || kind.generic;
      const role = voiceRole ? "voice" : kind.piano ? "instrument" : "instrument";
      const two = voiceRole && !kind.single ? hasTwoVoices(ns) : false;
      // Split: the name says two voices, two voices are written, or (with other staves) chords on most notes.
      // With four or more voice staves (S, A, T, B each on its own), chords are a divisi: not split
      const split = two && (kind.pair || (singleStaves < 4 && (two.written || (two.chordy && singleStaves + (grand.some(Boolean) ? 1 : 0) >= 2))));
      if (split) {
        const { upper, lower } = splitStaff(ns, model.measures);
        out.push({ tracks: [{ notes: upper }], clefs, role, voicePos: "upper", pair: kind.pair, srcName, mean: mean(upper) });
        out.push({ tracks: [{ notes: lower }], clefs, role, voicePos: "lower", pair: kind.pair, srcName, mean: mean(lower) });
      } else out.push({ whole: tracks.length === 1 ? p : null, tracks: [{ notes: ns }], clefs, role, srcName, mean: mean(ns), single: kind.single });
    });
  });

  // Names
  const voices = out.filter((o) => o.role === "voice");
  const unnamed = voices.filter((o) => !o.single && !o.pair && nameKind(o.srcName).generic);
  if (unnamed.length === voices.length && voices.length) {
    // Nothing readable: guess from how many there are and their ranges
    const means = voices.map((o) => (o.mean == null ? 60 : o.mean));
    let keys;
    const n = voices.length, lowest = Math.min(...means);
    const bassClef = (o) => o.clefs[1] && o.clefs[1].sign === "F";
    if (voices.some((o) => o.voicePos)) {
      // Some staves hold two voices: a treble staff's are soprano and alto, a bass staff's tenor and bass;
      // a staff of its own takes what is left (a bass staff: tenor unless the bass is taken … )
      keys = voices.map((o) => (o.voicePos ? (bassClef(o) ? (o.voicePos === "upper" ? "T" : "B") : o.voicePos === "upper" ? "S" : "A") : null));
      voices.forEach((o, i) => {
        if (keys[i]) return;
        const has = (k) => keys.includes(k), m = means[i];
        if (bassClef(o)) keys[i] = has("B") ? "T" : has("T") ? "B" : m >= 50 ? "T" : "B";
        else keys[i] = !has("S") && !has("A") ? byRange(m) : !has("S") ? "S" : !has("A") ? "A" : byRange(m);
      });
    } else if (n === 4) keys = ["S", "A", "T", "B"];
    else if (n === 3) keys = lowest < 56 ? ["S", "A", "M"] : ["S", "Mz", "A"];
    else if (n === 2) keys = means.every((m) => m >= 58) ? ["S", "A"] : means.every((m) => m < 58) ? ["T", "B"] : ["W", "M"];
    else if (n === 1) keys = [out.length === 1 ? "mel" : "mel"];
    else keys = means.map(byRange);
    voices.forEach((o, i) => { o.key = keys[i]; });
  } else {
    voices.forEach((o) => {
      if (o.single) o.key = o.single;
      else if (o.pair) o.key = o.pair[o.voicePos === "lower" ? 1 : 0];
      else if (!nameKind(o.srcName).generic) o.name = o.srcName.trim().slice(0, 40) + (o.voicePos ? " " + (o.voicePos === "upper" ? "1" : "2") : "");
      else o.key = byRange(o.mean == null ? 60 : o.mean);
    });
  }
  // A tenor read from a picture on a treble clef: choral scores write the tenor an octave higher than it is
  // sung, with a small 8 under the clef that homr does not read. Play it an octave lower, and say so on the clef
  if (fromOmr) out.forEach((o) => {
    const c = o.clefs[1];
    if (o.key !== "T" || o.tracks.length !== 1 || !c || c.sign !== "G" || c.octave) return;
    o.tracks[0].notes = o.tracks[0].notes.map((n) => ({ ...n, midi: n.midi - 12 }));
    o.clefs = { 1: { sign: "G", line: 2, octave: -1 } };
    o.whole = null;
    if (o.mean != null) o.mean -= 12;
  });
  // A note that homr read an octave off (the first notes after a |: at the start of a line, "Angels We Have Heard
  // on High" m. 9: soprano C6 for C5, alto F5 for F4): in a sung part, a single note that leaps 8 or more semitones
  // away from both its neighbours, in the same direction, and is within a fifth of both an octave lower (higher)
  if (fromOmr) out.forEach((o) => {
    if (o.role !== "voice" || o.tracks.length !== 1) return;
    const fixed = fixOctaveSlips(o.tracks[0].notes);
    if (fixed) { o.tracks[0].notes = fixed; o.whole = null; }
  });
  out.forEach((o, i) => {
    if (o.name) return;
    if (o.key) o.name = N[o.key];
    else if (o.role === "accompaniment") o.name = N.acc;
    else if (o.hand) o.name = N[o.hand];
    else o.name = o.srcName && !nameKind(o.srcName).generic ? o.srcName.trim().slice(0, 40) : N.part.replace("{n}", i + 1);
  });
  // The same name twice (two soprano staves …): number them
  const seen = {};
  out.forEach((o) => { seen[o.name] = (seen[o.name] || 0) + 1; });
  const nth = {};
  out.forEach((o) => { if (seen[o.name] > 1) { nth[o.name] = (nth[o.name] || 0) + 1; o.name = o.name + " " + nth[o.name]; } });

  // Every part is used as it is: keep the score (its lyrics, dynamics …), only with the names
  if (out.length === partEls.length && out.every((o, i) => o.whole === i)) {
    let kept = xml;
    out.forEach((o, i) => { kept = renamePart(kept, i, o.name); });
    return { xml: kept, parts: out.map((o) => ({ name: o.name, role: o.role })), kept: true };
  }

  // The new score: the same header and measures, one <part> per practice part
  const newModel = { measures: model.measures, parts: [], tracks: [], notes: [] };
  out.forEach((o, pi) => {
    const staves = o.tracks.length;
    newModel.parts.push({ id: "P" + (pi + 1), staves, clefs: staves > 1 ? o.clefs : { 1: o.clefs[1] } });
    o.tracks.forEach((tr, s) => {
      const t = newModel.tracks.length;
      newModel.tracks.push({ part: pi, staff: s + 1 });
      for (const n of tr.notes) newModel.notes.push({ id: newId(), track: t, start: n.start, dur: n.dur, midi: n.midi });
    });
  });
  const skeleton = parse(xml);
  const root = skeleton.querySelector("score-partwise");
  const firstPart = root.querySelector(":scope > part");
  const srcMeasures = firstPart ? kids(firstPart, "measure") : [];
  root.querySelectorAll(":scope > part").forEach((p) => p.remove());
  let list = root.querySelector(":scope > part-list");
  if (!list) { list = skeleton.createElement("part-list"); root.appendChild(list); }
  list.innerHTML = "";
  out.forEach((o, pi) => {
    const sp = skeleton.createElement("score-part");
    sp.setAttribute("id", "P" + (pi + 1));
    const nm = skeleton.createElement("part-name"); nm.textContent = o.name; sp.appendChild(nm);
    list.appendChild(sp);
    const partEl = skeleton.createElement("part");
    partEl.setAttribute("id", "P" + (pi + 1));
    srcMeasures.forEach((m, i) => {
      const nm2 = skeleton.createElement("measure");
      nm2.setAttribute("number", m.getAttribute("number") || String(i + 1));
      kids(m, "print").forEach((x) => nm2.appendChild(x.cloneNode(true)));
      kids(m, "barline").forEach((x) => nm2.appendChild(x.cloneNode(true)));
      partEl.appendChild(nm2);
    });
    root.appendChild(partEl);
  });
  const result = buildXml(newModel, serialize(skeleton), opts.tempo || null);
  return { xml: result, parts: out.map((o) => ({ name: o.name, role: o.role })) };
}

// ---------- Part names in a score ----------
export function partList(xml) {
  const doc = parse(xml);
  return Array.from(doc.querySelectorAll("score-partwise > part")).map((p, i) => {
    const id = p.getAttribute("id");
    const sp = doc.querySelector(`score-part[id="${id}"]`);
    let staves = 1;
    p.querySelectorAll("attributes staves").forEach((x) => { staves = Math.max(staves, +x.textContent || 1); });
    return { id, name: (sp && text(sp, "part-name")) || "", staves, index: i };
  });
}
export function renamePart(xml, index, name) {
  const doc = parse(xml);
  const p = Array.from(doc.querySelectorAll("score-partwise > part"))[index];
  if (!p) return xml;
  const sp = doc.querySelector(`score-part[id="${p.getAttribute("id")}"]`);
  if (!sp) return xml;
  let nm = kids(sp, "part-name")[0];
  if (!nm) { nm = doc.createElement("part-name"); sp.insertBefore(nm, sp.firstChild); }
  nm.textContent = String(name).trim().slice(0, 40);
  return serialize(doc);
}
