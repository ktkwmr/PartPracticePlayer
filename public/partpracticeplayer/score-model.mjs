// Score model for the editor: MusicXML <-> a flat list of notes on a time grid, and back.
//
// Times are in ticks, 24 per quarter note (PPQ), so 16ths (6), 32nds (3) and triplet
// 8ths (8) and 16ths (4) are whole numbers. The bar lines are taken from the time
// signatures, so a note keeps its place in its measure even when a measure the reader
// got wrong is too long or too short (those measures are flagged for the user).
//
// model = {
//   measures: [{ start, len, beats, beatType, fifths, src, flagged,     src: index of the measure in the
//                fwd, back, ending }]                                    source XML (-1 for a new one)
//             fwd / back: start |: / end :| repeat sign · ending: number of the 1st / 2nd … ending the
//             measure is in ("" for none)
//   parts:    [{ id, staves, clefs: { [staff]: { sign, line, octave } } }]   octave: <clef-octave-change> (tenor: -1)
//   tracks:   [{ part, staff }]                                          one per staff (piano: right / left)
//   notes:    [{ id, track, start, dur, midi, voice }]                    voice: the <voice> it was read from
//             (used to split a staff shared by two voices, parts.mjs; new notes have none)
// }

export const PPQ = 24;

const STEP_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const text = (el, sel) => { const x = el && el.querySelector(sel); return x ? x.textContent.trim() : null; };
const kids = (el, name) => Array.from(el.children).filter((c) => c.localName === name);

let nextId = 1;
export const newId = () => nextId++;

// ---------- Multi-measure rests ----------
// The reader writes "rest for 15 measures" as one measure with <multiple-rest>15</multiple-rest>.
// Add the missing empty measures so the playback and the editor have the right length.
export function expandMultiRests(xml) {
  if (!/<multiple-rest>/.test(xml)) return xml;
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const parts = Array.from(doc.querySelectorAll("score-partwise > part"));
  if (!parts.length) return xml;
  const first = kids(parts[0], "measure");
  let changed = false;
  // Walk backwards so the indexes of the measures still to visit stay valid
  for (let i = first.length - 1; i >= 0; i--) {
    const n = +(text(first[i], "multiple-rest") || 0);
    if (n <= 1) continue;
    for (const part of parts) {
      const m = kids(part, "measure")[i];
      if (!m) continue;
      // Only rests in it: then it really is the multi-measure rest
      if (Array.from(m.querySelectorAll("note")).some((x) => !x.querySelector("rest"))) continue;
      const len = measureDivisions(part, i);
      const staves = +(text(part, "attributes staves") || 1);
      let after = m;
      for (let k = 1; k < n; k++) {
        const e = doc.createElement("measure");
        let inner = "";
        for (let s = 1; s <= staves; s++) {
          if (s > 1) inner += `<backup><duration>${len.divs}</duration></backup>`;
          inner += `<note><rest measure="yes"/><duration>${len.divs}</duration><voice>${(s - 1) * 4 + 1}</voice><staff>${s}</staff></note>`;
        }
        e.innerHTML = inner;
        after.after(e);
        after = e;
      }
      changed = true;
    }
  }
  if (!changed) return xml;
  for (const part of parts) kids(part, "measure").forEach((m, i) => m.setAttribute("number", String(i + 1)));
  return new XMLSerializer().serializeToString(doc);
}

// ---------- Ties read as slurs ----------
// The reader (homr) has no symbol for a tie: a tie comes out as a slur. A slur that joins a
// note to the very next note of the same pitch (same staff, no gap) is a tie, so make it one,
// or the player strikes the held note again. Longer slurs and slurs between different
// pitches stay as they are.
export function slursToTies(xml) {
  if (!/<slur[\s/>]/.test(xml)) return xml;
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const parts = Array.from(doc.querySelectorAll("score-partwise > part"));
  let changed = false;
  for (const part of parts) {
    // open[staff]: notes with a slur start, waiting for the note that ends the slur
    const open = new Map();
    let divisions = 1, mStart = 0;
    for (const m of kids(part, "measure")) {
      let pos = 0, last = 0, end = 0;
      for (const el of Array.from(m.children)) {
        if (el.localName === "attributes") { if (text(el, "divisions")) divisions = +text(el, "divisions"); continue; }
        const dur = +(text(el, ":scope > duration") || 0) / divisions;
        if (el.localName === "backup") { pos -= dur; continue; }
        if (el.localName === "forward") { pos += dur; end = Math.max(end, pos); continue; }
        if (el.localName !== "note") continue;
        const chord = kids(el, "chord").length > 0;
        const onset = chord ? last : pos;
        if (!chord) { last = pos; pos += dur; end = Math.max(end, pos); }
        if (kids(el, "grace").length) continue;
        const pitch = kids(el, "pitch")[0];
        const slurs = Array.from(el.querySelectorAll("notations > slur"));
        if (!pitch || !slurs.length) continue;
        const staff = text(el, ":scope > staff") || "1", at = mStart + onset;
        const name = text(pitch, "step") + text(pitch, "octave");
        // Starts that ended before this note can no longer be tied
        const list = (open.get(staff) || []).filter((o) => o.end > at - 1e-6);
        open.set(staff, list);
        // homr writes the stop before the start on a note that does both
        for (const sl of slurs) {
          const type = sl.getAttribute("type");
          if (type === "stop") {
            const prev = list.find((o) => o.name === name && Math.abs(o.end - at) < 1e-6);
            if (!prev) continue;
            list.splice(list.indexOf(prev), 1);
            // Keep the first note's accidental (it is not printed again on the tied note)
            const alter = kids(prev.pitch, "alter")[0], mine = kids(pitch, "alter")[0];
            if (mine) mine.remove();
            if (alter) kids(pitch, "step")[0].after(alter.cloneNode(true));
            prev.slur.remove(); sl.remove();
            addTie(prev.note, "start"); addTie(el, "stop");
            changed = true;
          } else if (type === "start") {
            list.push({ note: el, pitch, name, slur: sl, end: at + dur });
          }
        }
      }
      mStart += end;
    }
  }
  if (!changed) return xml;
  doc.querySelectorAll("notations").forEach((n) => { if (!n.children.length) n.remove(); });
  return new XMLSerializer().serializeToString(doc);
}

// ---------- Rests read into a chord ----------
// The reader (homr) sometimes writes a rest and a note as one chord (an 8th rest, then <chord/> and a
// note: the rest under the top notes of the right hand). OSMD cannot draw that: sorting the chord by
// pitch reads the pitch of the rest, and on Safari ("undefined is not an object (evaluating
// 'e.sourceNote.Pitch.getHalfTone')") the whole score fails to draw. Drop the rests of a chord that
// has notes; the first note becomes the head. The chord moved time on by the length of its head
// (the rest): keep that with a <forward> or <backup> if the new head is shorter or longer.
export function fixRestChords(xml) {
  if (!/<chord\s*\/>/.test(xml)) return xml;
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  let changed = false;
  const isNote = (el) => el && el.localName === "note";
  const isChord = (el) => kids(el, "chord").length > 0;
  const isRest = (el) => kids(el, "rest").length > 0;
  for (const m of Array.from(doc.querySelectorAll("score-partwise > part > measure"))) {
    const els = Array.from(m.children);
    for (let i = 0; i < els.length; i++) {
      const head = els[i];
      if (!isNote(head) || isChord(head)) continue;
      const group = [head];
      while (isNote(els[i + 1]) && isChord(els[i + 1])) group.push(els[++i]);
      if (group.some((n) => kids(n, "grace").length)) continue;
      const rests = group.filter(isRest), notes = group.filter((n) => !isRest(n));
      if (!rests.length || !notes.length) continue;
      changed = true;
      const last = group[group.length - 1];
      for (const r of rests) r.remove();
      if (isRest(head)) {
        const first = notes[0];
        kids(first, "chord").forEach((c) => c.remove());
        const diff = +(text(head, ":scope > duration") || 0) - +(text(first, ":scope > duration") || 0);
        if (diff) {
          const el = doc.createElement(diff > 0 ? "forward" : "backup");
          const d = doc.createElement("duration"); d.textContent = String(Math.abs(diff)); el.appendChild(d);
          if (diff > 0) for (const name of ["voice", "staff"]) {
            const v = text(first, ":scope > " + name);
            if (v) { const x = doc.createElement(name); x.textContent = v; el.appendChild(x); }
          }
          const after = last.parentNode ? last : notes[notes.length - 1];
          after.parentNode.insertBefore(el, after.nextSibling);
        }
      }
    }
  }
  if (!changed) return xml;
  return new XMLSerializer().serializeToString(doc);
}

// ---------- Notes read as stray tuplets ----------
// The reader (homr) sometimes reads a plain note as a tuplet note (a 16th as a triplet 16th):
// it then gets 2/3 of its length, plays too early and the measure comes out short. homr marks
// a tuplet with a bracket (<tuplet> start / stop) only when the whole group is there, so a
// tuplet note outside a bracket is suspect. In a measure that is too short, make those notes
// plain again, but only when that makes the voice fill the measure exactly.
export function fixStrayTuplets(xml) {
  if (!/<time-modification>/.test(xml)) return xml;
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  let changed = false;
  for (const part of Array.from(doc.querySelectorAll("score-partwise > part"))) {
    let divisions = 1, beats = 4, beatType = 4;
    for (const m of kids(part, "measure")) {
      for (const a of kids(m, "attributes")) {
        if (text(a, "divisions")) divisions = +text(a, "divisions");
        if (text(a, "time beats")) { beats = +text(a, "time beats"); beatType = +text(a, "time beat-type"); }
      }
      const len = beats * 4 / beatType * divisions;
      // voices[v] = { total, open (inside a bracket), stray: [{ note, dur, plain }], extra }
      const voices = new Map();
      const voice = (el) => {
        const v = text(el, ":scope > voice") || "1";
        if (!voices.has(v)) voices.set(v, { total: 0, open: false, stray: [], extra: 0 });
        return voices.get(v);
      };
      for (const el of Array.from(m.children)) {
        if (el.localName === "forward") { voice(el).total += +(text(el, ":scope > duration") || 0); continue; }
        if (el.localName !== "note" || kids(el, "grace").length) continue;
        const v = voice(el), dur = +(text(el, ":scope > duration") || 0);
        const chord = kids(el, "chord").length > 0;
        if (!chord) v.total += dur;
        const tm = kids(el, "time-modification")[0];
        if (!tm) continue;
        const marks = Array.from(el.querySelectorAll("notations > tuplet")).map((x) => x.getAttribute("type"));
        if (marks.includes("start")) v.open = true;
        const inBracket = v.open;
        if (marks.includes("stop")) v.open = false;
        if (inBracket) continue;
        const actual = +(text(tm, "actual-notes") || 0), normal = +(text(tm, "normal-notes") || 0);
        const plain = dur * actual / normal;
        // Not a whole number of divisions: cannot be written plainly, leave the voice alone
        if (!actual || !normal || !Number.isInteger(plain)) { v.extra = NaN; continue; }
        v.stray.push({ note: el, plain });
        if (!chord) v.extra += plain - dur;
      }
      for (const v of voices.values()) {
        if (!v.stray.length || v.total >= len - 1e-6 || Math.abs(v.total + v.extra - len) > 1e-6) continue;
        for (const { note, plain } of v.stray) {
          kids(note, "duration")[0].textContent = String(plain);
          kids(note, "time-modification")[0].remove();
        }
        changed = true;
      }
    }
  }
  return changed ? new XMLSerializer().serializeToString(doc) : xml;
}

// ---------- 1st / 2nd endings the reader missed ----------
// The reader often misses the brackets of the 1st and 2nd endings, and then the 1st ending is played again
// after the repeat. A measure after :| alone cannot tell them from a plain repeat, but the 2nd ending usually
// starts like the 1st (the same words on the same chord: "De-" in "Angels We Have Heard on High"). So when
// the score has no endings at all and the measure after a :| starts with the same notes as the :| measure
// (at least 3/4 of the pitches on the first beat) and is much like it (at least half of all its notes, the
// same pitch at the same place), the :| measure becomes the 1st ending and the next one the 2nd. Other
// neighbouring measures of the score this was made for were at most 1/4 alike. Only for what the reader wrote.
export function guessEndings(xml) {
  if (/<ending[\s>]/.test(xml) || !/<repeat[^>]*backward/.test(xml)) return xml;
  const model = parseScore(xml);
  const ms = model.measures;
  const setOf = (i, firstOnly) => {
    const m = ms[i];
    return new Set(model.notes.filter((n) => n.start >= m.start && n.start < m.start + m.len && (!firstOnly || n.start === m.start))
      .map((n) => (firstOnly ? "" : n.track + ":" + (n.start - m.start) + ":") + n.midi));
  };
  const alike = (a, b) => { const all = new Set([...a, ...b]); let same = 0; a.forEach((x) => { if (b.has(x)) same++; }); return all.size ? same / all.size : 0; };
  const pairs = [];
  ms.forEach((m, i) => {
    if (!m.back || i + 1 >= ms.length) return;
    if (alike(setOf(i, true), setOf(i + 1, true)) >= 0.75 && alike(setOf(i), setOf(i + 1)) >= 0.5) pairs.push(i);
  });
  if (!pairs.length) return xml;
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const bar = (m, side) => {
    let b = kids(m, "barline").find((x) => (x.getAttribute("location") || "right") === side);
    if (!b) {
      b = doc.createElement("barline"); b.setAttribute("location", side);
      if (side === "left") m.insertBefore(b, kids(m, "note")[0] || kids(m, "backup")[0] || null); else m.appendChild(b);
    }
    return b;
  };
  const ending = (b, number, type, first) => {
    const e = doc.createElement("ending"); e.setAttribute("number", number); e.setAttribute("type", type);
    const rep = kids(b, "repeat")[0];
    if (first && kids(b, "bar-style")[0]) kids(b, "bar-style")[0].after(e); else if (rep) b.insertBefore(e, rep); else b.appendChild(e);
  };
  for (const part of Array.from(doc.querySelectorAll("score-partwise > part"))) {
    const measures = kids(part, "measure");
    for (const i of pairs) {
      const a = measures[ms[i].src], b = measures[ms[i + 1].src];
      if (!a || !b) continue;
      ending(bar(a, "left"), "1", "start", true);
      ending(bar(a, "right"), "1", "stop");
      ending(bar(b, "left"), "2", "start", true);
      ending(bar(b, "right"), "2", "discontinue");
    }
  }
  return new XMLSerializer().serializeToString(doc);
}

// ---------- A time signature that changes nothing ----------
// The reader's model knows only the bottom number of a time signature, and it sometimes sees one where
// there is none (on a choral score, a 16/16 at the start of a line with a rehearsal mark and |:). A change
// in the middle of the score that keeps the length of the measure (4/4 -> 16/16, 3/4 -> 12/16) is dropped.
// Only for what the reader wrote; MusicXML files are not changed.
// The reader read a start repeat |: at the head of a line (after the clef and key) as a time signature over 16
// (it has only the lower numbers of time signatures): 16/16 in 4/4 ("Angels We Have Heard on High", m. 9; a user's
// choir score). When that measure starts a line and a :| follows later with no |: in between, put |: there.
const repeatsOf = (m, dir) => kids(m, "barline").some((b) => kids(b, "repeat").some((r) => r.getAttribute("direction") === dir));
function startRepeatFromTime(doc, part, m) {
  if (!kids(m, "print").some((p) => p.getAttribute("new-system") === "yes" || p.getAttribute("new-page") === "yes")) return;
  const ms = kids(part, "measure"), i = ms.indexOf(m);
  if (i > 0 && repeatsOf(ms[i - 1], "forward")) return;
  let closed = false;
  for (const x of ms.slice(i)) {
    if (x !== m && repeatsOf(x, "forward")) return;
    if (repeatsOf(x, "backward")) { closed = true; break; }
  }
  if (!closed) return;
  const b = doc.createElement("barline");
  b.setAttribute("location", "left");
  const r = doc.createElement("repeat");
  r.setAttribute("direction", "forward");
  b.appendChild(r);
  m.insertBefore(b, m.querySelector(":scope > note, :scope > backup, :scope > forward"));
}
export function fixSameLengthTimes(xml) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  let changed = false;
  for (const part of Array.from(doc.querySelectorAll("score-partwise > part"))) {
    let cur = null;
    for (const m of kids(part, "measure")) {
      for (const a of kids(m, "attributes")) {
        for (const t of kids(a, "time")) {
          const beats = +text(t, "beats"), type = +text(t, "beat-type");
          if (!(beats > 0 && type > 0)) continue;
          const len = beats / type;
          if (cur != null && Math.abs(len - cur.len) < 1e-9 && (beats !== cur.beats || type !== cur.type)) {
            t.remove();
            if (type === 16) startRepeatFromTime(doc, part, m);
            changed = true;
            continue;
          }
          cur = { len, beats, type };
        }
        if (!a.children.length) a.remove();
      }
    }
  }
  return changed ? new XMLSerializer().serializeToString(doc) : xml;
}

// ---------- A measure as groups of notes ----------
// groups: each note with its chord tones and the elements just before it (directions …), in the order
// written, with its start and length (0 for a grace note) in divisions. tail: what comes after the last note.
function measureGroups(m) {
  const groups = [];
  let pos = 0, last = null, lead = [];
  for (const el of Array.from(m.children)) {
    const dur = +(text(el, ":scope > duration") || 0);
    if (el.localName === "backup") { pos -= dur; last = null; continue; }
    if (el.localName === "forward") { pos += dur; last = null; continue; }
    if (el.localName !== "note") { lead.push(el); last = null; continue; }
    if (kids(el, "chord").length && last) { last.els.push(el); continue; }
    const step = kids(el, "grace").length ? 0 : dur;
    last = { lead, els: [el], start: pos, step, rest: kids(el, "rest").length > 0,
      voice: text(el, ":scope > voice") || "1", staff: text(el, ":scope > staff") || "1" };
    lead = [];
    groups.push(last);
    pos += step;
  }
  return { groups, tail: lead };
}
// Write the measure again from its groups in time order, with the <backup>s and <forward>s it needs
function writeGroups(doc, m, groups, tail) {
  for (const c of Array.from(m.children)) c.remove();
  let at = 0;
  for (const g of groups.slice().sort((a, b) => a.start - b.start)) {
    if (g.start !== at) {
      const el = doc.createElement(g.start < at ? "backup" : "forward");
      const d = doc.createElement("duration"); d.textContent = String(Math.abs(at - g.start));
      el.appendChild(d);
      m.appendChild(el);
    }
    for (const el of [...g.lead, ...g.els]) m.appendChild(el);
    at = g.start + g.step;
  }
  for (const el of tail) m.appendChild(el);
}
const byKey = (groups, key) => {
  const map = new Map();
  for (const g of groups) {
    const k = key(g);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(g);
  }
  return map;
};

// ---------- A voice that ends before the bar line ----------
// The reader sometimes gives a measure one note value too little (a missed dot or flag), so the notes after
// a rest come too early: in a piano part, an eighth rest and two sixteenths that lead into the next measure
// were placed on beat 3 instead of 3½. In a voice that ends before the bar line and has a rest followed by
// notes, the missing time is given to that last rest, so the notes after it end on the bar line. The first
// measure (a pickup) is left alone. Only for what the reader wrote; MusicXML files are not changed.
const TYPES = [[4, "whole", 0], [3, "half", 1], [2, "half", 0], [1.5, "quarter", 1], [1, "quarter", 0], [0.75, "eighth", 1], [0.5, "eighth", 0], [0.375, "16th", 1], [0.25, "16th", 0], [0.125, "32nd", 0]];
function setNoteValue(doc, note, quarters) {
  const t = TYPES.find((x) => Math.abs(x[0] - quarters) < 1e-6);
  const type = kids(note, "type")[0];
  if (!t || !type) return;
  type.textContent = t[1];
  for (const d of kids(note, "dot")) d.remove();
  let after = type;
  for (let k = 0; k < t[2]; k++) { const d = doc.createElement("dot"); after.after(d); after = d; }
}
export function fixShortRests(xml) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  let changed = false;
  for (const part of Array.from(doc.querySelectorAll("score-partwise > part"))) {
    let divisions = 1, beats = 4, beatType = 4;
    kids(part, "measure").forEach((m, mi) => {
      for (const a of kids(m, "attributes")) {
        if (text(a, "divisions")) divisions = +text(a, "divisions");
        if (text(a, "time beats")) { beats = +text(a, "time beats"); beatType = +text(a, "time beat-type"); }
      }
      if (mi === 0 || m.querySelector("multiple-rest")) return;
      const len = beats * 4 / beatType * divisions;
      const { groups, tail } = measureGroups(m);
      const voices = byKey(groups, (g) => g.voice + "/" + g.staff);
      let moved = false;
      for (const vg of voices.values()) {
        vg.sort((a, b) => a.start - b.start);
        const end = vg.reduce((e, g) => Math.max(e, g.start + g.step), 0);
        const missing = len - end;
        if (missing < 1e-6 || missing > len / 2) continue;
        // The last rest that has notes after it
        let r = -1;
        for (let k = vg.length - 2; k >= 0; k--) if (vg[k].rest && vg.slice(k + 1).some((g) => !g.rest)) { r = k; break; }
        if (r < 0) continue;
        const rest = vg[r], dur = kids(rest.els[0], "duration")[0];
        if (!dur) continue;
        rest.step += missing;
        dur.textContent = String(rest.step);
        setNoteValue(doc, rest.els[0], rest.step / divisions);
        for (const g of vg.slice(r + 1)) g.start += missing;
        moved = true;
      }
      if (!moved) return;
      writeGroups(doc, m, groups, tail);
      changed = true;
    });
  }
  return changed ? new XMLSerializer().serializeToString(doc) : xml;
}

// ---------- Notes placed after the bar line ----------
// The reader (homr) writes the notes of a grand staff in one stream and moves back with
// <backup> when it goes to the other staff. Sometimes it misses a backup: a note that starts
// while a longer note of the other staff is still sounding is then put after that note, and
// the notes after it come out late, past the bar line. The notes of each voice are still
// written in order and their lengths still add up. In a measure that runs past the bar line,
// place each voice whose notes add up to the measure one after another from the start.
export function fixVoiceOverflow(xml) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  let changed = false;
  for (const part of Array.from(doc.querySelectorAll("score-partwise > part"))) {
    let divisions = 1, beats = 4, beatType = 4;
    for (const m of kids(part, "measure")) {
      for (const a of kids(m, "attributes")) {
        if (text(a, "divisions")) divisions = +text(a, "divisions");
        if (text(a, "time beats")) { beats = +text(a, "time beats"); beatType = +text(a, "time beat-type"); }
      }
      if (m.querySelector("multiple-rest")) continue;
      const len = beats * 4 / beatType * divisions;
      const found = measureGroups(m), groups = found.groups;
      let tail = found.tail;
      const voices = byKey(groups, (g) => g.voice);
      let moved = false;
      // Only measures where a voice runs past the bar line
      if (!groups.some((g) => g.start + g.step > len + 1e-6)) continue;
      for (const [v, vg] of voices) {
        let total = vg.reduce((s, g) => s + g.step, 0);
        const past = vg.some((g) => g.start + g.step > len + 1e-6);
        // A voice that runs past the bar line and is too long by exactly one of its rests: the reader
        // made up that rest (a bass 8th read as a treble 8th rest + a bass 16th, with no backup). Drop it,
        // when only one rest has that length.
        if (past && total > len + 1e-6) {
          const extra = vg.filter((g) => g.rest && Math.abs(g.step - (total - len)) < 1e-6);
          if (extra.length === 1) {
            const g = extra[0];
            for (const el of g.els) el.remove();
            // Its directions (if any) go with the next note
            const i = groups.indexOf(g);
            if (groups[i + 1]) groups[i + 1].lead = [...g.lead, ...groups[i + 1].lead];
            else tail = [...g.lead, ...tail];
            groups.splice(i, 1);
            vg.splice(vg.indexOf(g), 1);
            total = len;
            moved = true;
          }
        }
        // A voice whose notes add up to the measure: place them one after another, in the order written.
        // A voice that is too short but itself runs past the bar line (its place was pushed by the other
        // voice) too: its notes stay in order and only the end of the measure is left empty.
        if (Math.abs(total - len) > 1e-6 && !(past && total < len)) continue;
        let at = 0;
        for (const g of vg) {
          if (Math.abs(g.start - at) > 1e-6) { g.start = at; moved = true; }
          at += g.step;
        }
      }
      if (!moved) continue;
      writeGroups(doc, m, groups, tail);
      changed = true;
    }
  }
  return changed ? new XMLSerializer().serializeToString(doc) : xml;
}

// ---------- A note of one voice put after a note of the other voice of its staff ----------
// In a staff shared by two voices (soprano and alto of a choir score), when one voice has a dotted quarter and
// an 8th and the other two quarters, the reader (homr) sometimes puts the 8th after the second quarter of the
// other voice instead of after the dotted quarter: the 8th and the notes after it come an 8th late, and the
// measure runs past the bar line ("Angels We Have Heard on High", measures 2, 4, 6 and 8: soprano C. B♭ A,
// alto G E F). In a staff that runs past the bar line by d, try each note: move it and every later note of the
// staff d earlier. A try is kept when the staff then ends on the bar line, the moved note starts where another
// note of the staff ends (it follows that note, in its voice) and no voice gets new overlapping notes (notes
// that already overlapped another one of their voice are let be: the reader put two voices in one there).
// Done only when exactly one note works. Only for what the reader wrote.
const overlapping = (gs) => {
  const out = new Set();
  for (const a of gs) for (const b of gs) {
    if (a !== b && a.voice === b.voice && a.step > 0 && b.step > 0 && a.start < b.start + b.step - 1e-6 && b.start < a.start + a.step - 1e-6) out.add(a);
  }
  return out;
};
export function fixStaffShift(xml) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  let changed = false;
  for (const part of Array.from(doc.querySelectorAll("score-partwise > part"))) {
    let divisions = 1, beats = 4, beatType = 4;
    for (const m of kids(part, "measure")) {
      for (const a of kids(m, "attributes")) {
        if (text(a, "divisions")) divisions = +text(a, "divisions");
        if (text(a, "time beats")) { beats = +text(a, "time beats"); beatType = +text(a, "time beat-type"); }
      }
      if (m.querySelector("multiple-rest")) continue;
      const len = beats * 4 / beatType * divisions;
      const { groups, tail } = measureGroups(m);
      let moved = false;
      for (const sg of byKey(groups, (g) => g.staff).values()) {
        const end = sg.reduce((e, g) => Math.max(e, g.start + g.step), 0);
        const d = end - len;
        if (d < 1e-6 || d > len / 4 + 1e-6) continue;
        const before = overlapping(sg);
        const fits = [];
        for (const n of sg) {
          const at = n.start - d;
          if (at < 1e-6 || n.step === 0) continue;
          const prev = sg.filter((g) => g !== n && g.step > 0 && g.start < at && Math.abs(g.start + g.step - at) < 1e-6);
          if (!prev.length) continue;
          for (const p of prev) {
            const trial = sg.map((g) => ({ g, start: g.start >= n.start - 1e-6 ? g.start - d : g.start, step: g.step, voice: g === n ? p.voice : g.voice }));
            if (trial.some((t) => t.start + t.step > len + 1e-6)) continue;
            const now = overlapping(trial);
            if ([...now].some((t) => !before.has(t.g) && ![...now].some((u) => u !== t && u.voice === t.voice && before.has(u.g) &&
              u.start < t.start + t.step - 1e-6 && t.start < u.start + u.step - 1e-6))) continue;
            fits.push({ n, p, trial });
          }
        }
        if (fits.length !== 1) continue;
        const { n, p, trial } = fits[0];
        for (const t of trial) t.g.start = t.start;
        if (n.voice !== p.voice) {
          n.voice = p.voice;
          for (const el of n.els) { const v = kids(el, "voice")[0]; if (v) v.textContent = p.voice; }
        }
        moved = true;
      }
      if (!moved) continue;
      writeGroups(doc, m, groups, tail);
      changed = true;
    }
  }
  return changed ? new XMLSerializer().serializeToString(doc) : xml;
}

// ---------- A note read an octave off at the start of a line ----------
// The reader (homr) sometimes reads the first notes of a line an octave off ("Angels We Have Heard on High",
// m. 9, the first measure of a line, after |:: soprano C6 for C5, alto F5 for F4). The first note of each voice
// in the first measure of a line (<print new-system> or new-page) is moved an octave when it leaps 8 or more
// semitones away from both the last note of its voice in the measure before and the next note of its voice, in
// the same direction, and is then within a fifth of both (of the nearest note of a chord). Not an octave leap
// there and back. The same rule as fixOctaveSlips in parts.mjs, which is used for
// every note of a sung part; here only where the reader slips, so leaps in piano music are left alone.
// Only for what the reader wrote.
const midiOf = (el) => (+text(el, "pitch octave") + 1) * 12 + STEP_PC[text(el, "pitch step")] + Math.round(+(text(el, "pitch alter") || 0));
const pitched = (g) => !g.rest && g.step > 0 && g.els.every((el) => kids(el, "pitch").length);
export function fixLineStartOctaves(xml) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  let changed = false;
  for (const part of Array.from(doc.querySelectorAll("score-partwise > part"))) {
    let last = new Map();
    for (const m of kids(part, "measure")) {
      const { groups } = measureGroups(m);
      const voices = byKey(groups.filter(pitched), (g) => g.staff + "/" + g.voice);
      const lineStart = kids(m, "print").some((p) => p.getAttribute("new-system") === "yes" || p.getAttribute("new-page") === "yes");
      if (lineStart) {
        for (const [k, vg] of voices) {
          vg.sort((a, b) => a.start - b.start);
          const [g, after] = vg, before = last.get(k);
          if (!before || !after || g.start > 1e-6 || g.els.length !== 1) continue;
          const n = midiOf(g.els[0]);
          const near = (grp) => grp.els.map(midiOf).reduce((b, x) => (Math.abs(x - n) < Math.abs(b - n) ? x : b));
          const up = n - near(before), down = n - near(after);
          if (Math.sign(up) !== Math.sign(down) || Math.abs(up) < 8 || Math.abs(down) < 8) continue;
          if (Math.abs(up) === 12 && Math.abs(down) === 12) continue;
          const to = n - 12 * Math.sign(up);
          if (Math.abs(to - near(before)) > 7 || Math.abs(to - near(after)) > 7) continue;
          const oct = g.els[0].querySelector("pitch > octave");
          oct.textContent = String(+oct.textContent - Math.sign(up));
          changed = true;
        }
      }
      const next = new Map(last);
      for (const [k, vg] of voices) next.set(k, vg.reduce((a, b) => (b.start >= a.start ? b : a)));
      last = next;
    }
  }
  return changed ? new XMLSerializer().serializeToString(doc) : xml;
}

// ---------- Triplet notes read as plain notes ----------
// In a run of triplets (a quarter and an 8th under a 3), the reader (homr) sometimes reads the quarter
// (or a quarter rest) as a plain one: it then gets 12 divisions instead of 8 and the measure comes out
// too long ("Sanpo": the rest of a ┌3┐ rest-8th group, and the bass G of a ⌊3⌋ quarter-8th group).
// In a voice that is too long, some of the plain notes right next to a triplet note of 1/3 their length are made
// triplet notes too: those that make the voice exactly as long as the measure and leave every run of triplet notes
// in whole groups (a quarter and an 8th, three 8ths …). Of those choices, the one with the fewest groups that
// start with the shorter note (⌊3⌋ 8th-quarter is much rarer than quarter-8th) is taken, if only one has the
// fewest. In measure 19 of "Sanpo" (┌3┐ rest-chord twice, a plain quarter chord, three triplet 8ths), the
// rests are made triplets, not the plain chord. Where the reader also put one of those notes in a voice of its
// own (the bass of measure 11), the notes of the staff are taken together, in the order written, when the
// measure runs past the bar line. The voices that then add up to the measure are placed one after another
// from the start. Only for what the reader wrote.
const tripletOf = (g) => {
  const tm = kids(g.els[0], "time-modification")[0];
  return tm && text(tm, "actual-notes") === "3" && text(tm, "normal-notes") === "2";
};
// The plain notes of a stream right next to a triplet note of 1/3 their length
function plainInTriplets(stream) {
  return stream.filter((g, i) => g.step && !kids(g.els[0], "time-modification").length && Number.isInteger(g.step * 2 / 3) &&
    [stream[i - 1], stream[i + 1]].some((h) => h && tripletOf(h) && Math.abs(h.step * 3 - g.step) < 1e-6));
}
// The plain notes right next to a triplet note of the same written value (an 8th next to a triplet 8th): the first
// note of a ⌊3⌋ of three 8ths read as a plain 8th (a recorder score, tenor, m. 6: 8th, rest, 8th under a 3)
function plainLikeTriplets(stream) {
  return stream.filter((g, i) => g.step && !kids(g.els[0], "time-modification").length && Number.isInteger(g.step * 2 / 3) &&
    [stream[i - 1], stream[i + 1]].some((h) => h && tripletOf(h) && Math.abs(h.step * 3 / 2 - g.step) < 1e-6));
}
// The triplet groups of a stream (each step marked triplet or not), in the order written: each run of triplet
// notes is cut into groups that add up to three of their shortest note. null if a run does not come out whole.
function tripletGroups(items) {
  const out = [];
  let run = [];
  for (const it of [...items, null]) {
    if (it && it.triplet) {
      run.push(it.step);
      const sum = run.reduce((a, b) => a + b, 0), target = 3 * Math.min(...run);
      if (sum > target + 1e-6) return null;
      if (Math.abs(sum - target) < 1e-6) { out.push(run); run = []; }
    } else if (run.length) return null;
  }
  return out;
}
function makeTriplet(doc, g) {
  for (const el of g.els) {
    const d = kids(el, "duration")[0];
    if (d) d.textContent = String(g.step * 2 / 3);
    const tm = doc.createElement("time-modification");
    for (const [n, v] of [["actual-notes", "3"], ["normal-notes", "2"]]) {
      const x = doc.createElement(n); x.textContent = v; tm.appendChild(x);
    }
    const before = Array.from(el.children).find((c) => !["chord", "grace", "pitch", "rest", "unpitched", "duration",
      "tie", "cue", "instrument", "footnote", "level", "voice", "type", "dot", "accidental"].includes(c.localName));
    el.insertBefore(tm, before || null);
  }
  g.step = g.step * 2 / 3;
}
// The time signature of one staff read differently from the others: the reader (homr) works out the time of each
// part on its own, and took the C of a staff full of triplets it had read as plain 8ths for 6/4. When all the other
// parts (two or more) agree at that measure, the odd one gets their time signature. Only for what the reader wrote.
export function fixPartTimes(xml) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const parts = Array.from(doc.querySelectorAll("score-partwise > part")).map((p) => kids(p, "measure"));
  if (parts.length < 3) return xml;
  let changed = false;
  const now = parts.map(() => "");
  for (let i = 0; i < Math.max(...parts.map((p) => p.length)); i++) {
    const own = parts.map((p) => (p[i] ? Array.from(p[i].querySelectorAll("attributes > time")).filter((t) => text(t, "beats") && text(t, "beat-type")) : []));
    own.forEach((ts, p) => { if (ts.length) now[p] = text(ts[ts.length - 1], "beats") + "/" + text(ts[ts.length - 1], "beat-type"); });
    own.forEach((ts, p) => {
      const others = new Set(now.filter((_, k) => k !== p));
      if (!ts.length || others.size !== 1 || others.has(now[p]) || others.has("")) return;
      const [beats, type] = [...others][0].split("/");
      for (const t of ts) {
        kids(t, "beats")[0].textContent = beats; kids(t, "beat-type")[0].textContent = type;
        t.removeAttribute("symbol");
      }
      now[p] = [...others][0];
      changed = true;
    });
  }
  return changed ? new XMLSerializer().serializeToString(doc) : xml;
}
// Whole triplets read as plain notes: on an iPhone the reader took all twelve notes of ⌊3⌋⌊3⌋⌊3⌋⌊3⌋ for plain 8ths
// (6 beats in 4/4), and quarter-8th three times after a quarter for plain ones (5½ beats); the notes past the bar
// line then ran into the next measure. Cuts a stream that is too long into plain notes and triplet groups (notes in
// a row that add up to three of the shortest) so that it fills the measure exactly. Every group starts on a multiple
// of its own length, as triplets are written on the beat, and every note read as a triplet note is in a group. Of
// the ways to do that, the one with the fewest groups that start with the shorter note is taken, then the one with
// the fewest groups of unequal notes (a quarter, three 8ths: the 8ths are the triplet), if only one is left. A measure a beat
// or more too long (beat: its length) takes the first of them anyway: it is full of triplets with a note missing
// (eleven 8ths), and left as it is, its last notes would push out those of the next measure.
// Returns the plain notes to make triplet notes, or null.
function wholeTriplets(stream, len, beat) {
  const notes = stream.filter((g) => g.step), eq = (a, b) => Math.abs(a - b) < 1e-6;
  // Tuplets of another kind: leave the measure alone
  if (notes.some((g) => kids(g.els[0], "time-modification").length && !tripletOf(g))) return null;
  const written = notes.map((g) => (tripletOf(g) ? g.step * 3 / 2 : g.step));
  const rest = new Array(notes.length + 1).fill(0); // the shortest the notes from i on can be
  for (let i = notes.length - 1; i >= 0; i--) rest[i] = rest[i + 1] + written[i] * 2 / 3;
  let best = null, bestScore = Infinity, tie = false, tries = 0;
  const go = (i, at, picked, score) => {
    if (score > bestScore || at + rest[i] > len + 1e-6 || ++tries > 20000) return;
    if (i === notes.length) {
      if (!eq(at, len)) return;
      if (score === bestScore) { tie = true; return; }
      tie = false; best = picked; bestScore = score;
      return;
    }
    for (let k = 2; k <= 3 && i + k <= notes.length; k++) {
      const w = written.slice(i, i + k), sum = w.reduce((a, b) => a + b, 0), min = Math.min(...w), span = sum * 2 / 3;
      if (!eq(sum, 3 * min) || !eq(at / span, Math.round(at / span))) continue;
      go(i + k, at + span, [...picked, ...notes.slice(i, i + k).filter((g) => !tripletOf(g))], score + (w[0] < Math.max(...w) ? 100 : k === 2 ? 1 : 0));
    }
    if (!tripletOf(notes[i])) go(i + 1, at + written[i], picked, score);
  };
  go(0, 0, [], 0);
  return best && best.length && (!tie || stream.reduce((s, g) => s + g.step, 0) - len >= beat - 1e-6) && tries <= 20000 ? best : null;
}
// Grace notes read as triplet notes: two small 16ths before a ⌊3⌋ of three 8ths came as five triplet 8ths without
// a bracket ("Totoro" for recorders, sopranino, m. 5-7), so the measure was two triplet 8ths too long and
// fixPlainTriplets made the quarters around them triplet notes. In a voice too long by exactly two of its triplet
// notes for each run of five equal ones (no rests, no chords, no bracket), the first two of the run are made grace
// notes. Goes before fixPlainTriplets. Only for what the reader wrote.
function makeGrace(doc, g) {
  const el = g.els[0];
  for (const name of ["duration", "time-modification", "dot"]) for (const c of kids(el, name)) c.remove();
  el.insertBefore(doc.createElement("grace"), el.firstChild);
  const type = kids(el, "type")[0];
  if (type) type.textContent = "16th";
  g.step = 0;
}
export function fixGraceTriplets(xml) {
  if (!/<time-modification>/.test(xml)) return xml;
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  let changed = false;
  for (const part of Array.from(doc.querySelectorAll("score-partwise > part"))) {
    let divisions = 1, beats = 4, beatType = 4;
    for (const m of kids(part, "measure")) {
      for (const a of kids(m, "attributes")) {
        if (text(a, "divisions")) divisions = +text(a, "divisions");
        if (text(a, "time beats")) { beats = +text(a, "time beats"); beatType = +text(a, "time beat-type"); }
      }
      if (m.querySelector("multiple-rest") || !m.querySelector("time-modification")) continue;
      const len = beats * 4 / beatType * divisions;
      const { groups, tail } = measureGroups(m);
      let moved = false;
      for (const vg of byKey(groups, (g) => g.voice).values()) {
        const runs = [];
        let run = [];
        for (const g of [...vg, null]) {
          if (g && g.step && tripletOf(g)) { run.push(g); continue; }
          if (run.length) runs.push(run);
          run = [];
        }
        const fives = runs.filter((r) => r.length === 5 && r.every((g) => g.step === r[0].step && !g.rest &&
          g.els.length === 1 && !g.els[0].querySelector("tuplet")));
        const over = vg.reduce((s, g) => s + g.step, 0) - len;
        if (!fives.length || Math.abs(fives.reduce((s, r) => s + 2 * r[0].step, 0) - over) > 1e-6) continue;
        for (const r of fives) for (const g of r.slice(0, 2)) makeGrace(doc, g);
        moved = true;
      }
      if (!moved) continue;
      // The other voices too: a <backup> counted from the end of the long one put them late
      for (const vg of byKey(groups, (g) => g.voice).values()) {
        if (Math.abs(vg.reduce((s, g) => s + g.step, 0) - len) > 1e-6) continue;
        let at = 0;
        for (const g of vg) { g.start = at; at += g.step; }
      }
      writeGroups(doc, m, groups, tail);
      changed = true;
    }
  }
  return changed ? new XMLSerializer().serializeToString(doc) : xml;
}
export function fixPlainTriplets(xml) {
  if (!/<time-modification>/.test(xml)) return xml;
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  let changed = false;
  for (const part of Array.from(doc.querySelectorAll("score-partwise > part"))) {
    let divisions = 1, beats = 4, beatType = 4;
    // A part without triplets can have divisions that a triplet note does not fit in
    if (Array.from(part.querySelectorAll("attributes > divisions")).some((d) => +d.textContent % 6)) {
      for (const d of part.querySelectorAll("attributes > divisions, duration")) d.textContent = String(+d.textContent * 6);
    }
    for (const m of kids(part, "measure")) {
      for (const a of kids(m, "attributes")) {
        if (text(a, "divisions")) divisions = +text(a, "divisions");
        if (text(a, "time beats")) { beats = +text(a, "time beats"); beatType = +text(a, "time beat-type"); }
      }
      if (m.querySelector("multiple-rest")) continue;
      const len = beats * 4 / beatType * divisions;
      const { groups, tail } = measureGroups(m);
      const total = (vg) => vg.reduce((s, g) => s + g.step, 0);
      // Shorten the plain notes of a stream that is too long, if that makes it fit the measure exactly
      const fit = (stream) => fitWith(stream, plainInTriplets(stream)) || fitWith(stream, plainLikeTriplets(stream)) || fitWhole(stream);
      const fitWhole = (stream) => {
        if (total(stream) - len < 1e-6) return false;
        const plain = wholeTriplets(stream, len, divisions);
        if (!plain) return false;
        for (const g of plain) makeTriplet(doc, g);
        return true;
      };
      const fitWith = (stream, cands) => {
        const over = total(stream) - len;
        if (over < 1e-6) return false;
        if (!cands.length || cands.length > 12) return false;
        let best = null, bestScore = Infinity, tie = false;
        for (let mask = 1; mask < 1 << cands.length; mask++) {
          const fix = cands.filter((g, k) => mask & (1 << k));
          if (Math.abs(fix.reduce((s, g) => s + g.step / 3, 0) - over) > 1e-6) continue;
          const tg = tripletGroups(stream.filter((g) => g.step).map((g) => fix.includes(g)
            ? { step: g.step * 2 / 3, triplet: true } : { step: g.step, triplet: tripletOf(g) }));
          if (!tg) continue;
          // Groups that start with the shorter note (8th-quarter)
          const score = tg.filter((x) => x.length > 1 && x[0] < Math.max(...x)).length;
          if (score < bestScore) { best = fix; bestScore = score; tie = false; } else if (score === bestScore) tie = true;
        }
        if (!best || tie) return false;
        for (const g of best) makeTriplet(doc, g);
        return true;
      };
      let moved = false;
      for (const vg of byKey(groups, (g) => g.voice).values()) if (fit(vg)) moved = true;
      if (!moved && groups.some((g) => g.start + g.step > len + 1e-6)) {
        for (const sg of byKey(groups, (g) => g.staff).values()) {
          if (new Set(sg.map((g) => g.voice)).size < 2 || !fit(sg)) continue;
          // One voice: the one the staff starts with
          const voice = sg[0].voice;
          for (const g of sg) {
            g.voice = voice;
            for (const el of g.els) { const v = kids(el, "voice")[0]; if (v) v.textContent = voice; }
          }
          moved = true;
        }
      }
      if (!moved) continue;
      for (const vg of byKey(groups, (g) => g.voice).values()) {
        if (Math.abs(total(vg) - len) > 1e-6) continue;
        let at = 0;
        for (const g of vg) { g.start = at; at += g.step; }
      }
      writeGroups(doc, m, groups, tail);
      changed = true;
    }
  }
  return changed ? new XMLSerializer().serializeToString(doc) : xml;
}

// ---------- Triplets without their bracket ----------
// The reader (homr) writes the 3 of a triplet (<tuplet> start / stop) only for some groups; the notes of
// the others have the right length (<time-modification>) but are drawn without the 3, as if they were plain
// 8ths and quarters ("Sanpo", from measure 11). In each voice, the triplet notes outside a bracket are
// grouped in the order written, and a group gets a bracket when its notes add up to two of its shortest
// value (three 8ths, a quarter and an 8th, three quarters). A group that goes past that is left alone.
// The reader also puts brackets in the wrong places: quarter-8th three times under three 3s came as (quarter-8th-
// quarter)(8th-quarter-8th). Where a bracket is not a whole group and the run of triplet notes it stands in can be
// cut into whole groups, the brackets of that run are taken out and written again.
function dropWrongBrackets(vg) {
  const marksOf = (g) => g.els.flatMap((el) => Array.from(el.querySelectorAll("notations > tuplet")));
  const has = (g, type) => marksOf(g).some((x) => x.getAttribute("type") === type);
  let run = [], changed = false;
  for (const g of [...vg, null]) {
    if (g && tripletOf(g)) { run.push(g); continue; }
    let from = -1, wrong = false;
    run.forEach((x, i) => {
      if (has(x, "start")) { if (from >= 0) wrong = true; from = i; }
      if (!has(x, "stop")) return;
      const steps = from < 0 ? [] : run.slice(from, i + 1).map((y) => y.step);
      if (!steps.length || Math.abs(steps.reduce((a, b) => a + b, 0) - 3 * Math.min(...steps)) > 1e-6) wrong = true;
      from = -1;
    });
    if ((wrong || from >= 0) && tripletGroups(run.map((x) => ({ step: x.step, triplet: true })))) {
      for (const x of run) for (const t of marksOf(x)) {
        const n = t.parentNode;
        t.remove();
        if (!n.children.length) n.remove();
      }
      changed = true;
    }
    run = [];
  }
  return changed;
}
export function addTupletBrackets(xml) {
  if (!/<time-modification>/.test(xml)) return xml;
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  let changed = false;
  const mark = (g, type) => {
    for (const el of g.els) {
      let n = kids(el, "notations")[0];
      if (!n) { n = doc.createElement("notations"); el.insertBefore(n, kids(el, "lyric")[0] || null); }
      const t = doc.createElement("tuplet"); t.setAttribute("type", type);
      n.appendChild(t);
    }
  };
  for (const m of doc.querySelectorAll("score-partwise > part > measure")) {
    if (!m.querySelector("time-modification")) continue;
    const { groups } = measureGroups(m);
    for (const vg of byKey(groups.filter((g) => g.step), (g) => g.voice + "/" + g.staff).values()) {
      if (dropWrongBrackets(vg)) changed = true;
      let open = false, run = [];
      for (const g of vg) {
        const marks = g.els.flatMap((el) => Array.from(el.querySelectorAll("notations > tuplet")).map((x) => x.getAttribute("type")));
        if (marks.includes("start")) open = true;
        const inBracket = open;
        if (marks.includes("stop")) open = false;
        if (inBracket || !tripletOf(g)) { run = []; continue; }
        run.push(g);
        const sum = run.reduce((s, x) => s + x.step, 0), target = 3 * Math.min(...run.map((x) => x.step));
        if (sum > target + 1e-6) { run = [g]; continue; }
        if (Math.abs(sum - target) < 1e-6 && run.length > 1) {
          mark(run[0], "start");
          mark(run[run.length - 1], "stop");
          changed = true;
          run = [];
        }
      }
    }
  }
  return changed ? new XMLSerializer().serializeToString(doc) : xml;
}

// ---------- Repeat signs and endings (1st / 2nd endings) ----------
// The reader (homr 0.7.0) writes them in shapes that players follow wrongly:
// - The start repeat sign |: goes into the right bar line of the measure it starts. A forward repeat
//   on a right bar line means nothing, so the end repeat :| goes back to the start of the piece.
// - After an end repeat :|, the end of the 1st ending goes into a measure of its own, with no notes.
//   (A start repeat at the start of a line, after the clef, also leaves a measure with no notes.)
//   Such a measure shifts the following measures of that staff against the other staves.
// - The ending numbers are counted from the measure numbers, so a 2nd ending after a missed end of
//   the 1st one is numbered 1 again.
// Moves the start repeats to the left bar line, removes the measures without notes (their bar line
// marks go to the measure before, everything else to the next one), and writes the endings again:
// each ending runs from its start to its end repeat (or its end mark, or the next ending), and an
// ending right after one that went back with :| gets the next number.
export function fixRepeats(xml) {
  if (!/<repeat|<ending/.test(xml)) return xml;
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const parts = Array.from(doc.querySelectorAll("score-partwise > part"));
  const hasNotes = (m) => kids(m, "note").length > 0;
  const loc = (b) => b.getAttribute("location") || "right";
  const barline = (m, where) => {
    const old = kids(m, "barline").find((b) => loc(b) === where);
    if (old) return old;
    const b = doc.createElement("barline");
    b.setAttribute("location", where);
    if (where === "left") m.insertBefore(b, kids(m, "note")[0] || m.querySelector(":scope > backup, :scope > forward") || null);
    else m.appendChild(b);
    return b;
  };
  // <barline>: bar-style … ending, repeat (in this order)
  const add = (b, el) => {
    if (el.localName === "bar-style") { if (!kids(b, "bar-style").length) b.insertBefore(el, b.firstChild); return; }
    if (el.localName === "repeat" && kids(b, "repeat").length) return;
    if (el.localName === "ending") b.insertBefore(el, kids(b, "repeat")[0] || null);
    else b.appendChild(el);
  };
  const dropEmpty = (b) => { if (!b.children.length) b.remove(); };
  let changed = false;
  // A first measure without notes is a pickup in which this staff has nothing, if another staff has notes
  const pickup = parts.some((p) => { const m = kids(p, "measure")[0]; return m && hasNotes(m); });
  for (const part of parts) {
    // Start repeats on a right bar line
    for (const m of kids(part, "measure")) {
      for (const b of kids(m, "barline")) {
        if (loc(b) !== "right") continue;
        for (const r of kids(b, "repeat")) {
          if (r.getAttribute("direction") !== "forward") continue;
          add(barline(m, "left"), r);
          changed = true;
        }
        dropEmpty(b);
      }
    }
    // Measures without notes
    let ms = kids(part, "measure");
    ms.forEach((m, i) => {
      if (hasNotes(m) || (i === 0 && pickup) || ms.length < 2) return;
      const prev = ms.slice(0, i).reverse().find((x) => x.parentNode), next = ms[i + 1];
      for (const b of kids(m, "barline")) {
        const to = loc(b) === "left" ? (next ? barline(next, "left") : null) : (prev ? barline(prev, "right") : null);
        if (to) for (const el of Array.from(b.children)) add(to, el);
      }
      const rest = Array.from(m.children).filter((c) => c.localName !== "barline");
      if (next) {
        const first = next.firstChild;
        for (const el of rest) next.insertBefore(el, first);
      }
      m.remove();
      changed = true;
    });
    ms = kids(part, "measure");
    if (changed) ms.forEach((m, i) => m.setAttribute("number", String(i + 1)));
    // Endings
    const endsOf = (m, side) => kids(m, "barline").filter((b) => loc(b) === side).flatMap((b) => kids(b, "ending"));
    const back = ms.map((m) => kids(m, "barline").some((b) => loc(b) === "right" && kids(b, "repeat").some((r) => r.getAttribute("direction") === "backward")));
    const starts = [], stops = [];
    ms.forEach((m, i) => {
      const all = kids(m, "barline").flatMap((b) => kids(b, "ending"));
      if (all.some((e) => e.getAttribute("type") === "start")) starts.push(i);
      const s = endsOf(m, "right").find((e) => e.getAttribute("type") !== "start");
      stops[i] = s ? s.getAttribute("type") : null;
    });
    if (!starts.length && !stops.some(Boolean)) continue;
    const endings = [];
    starts.forEach((i, k) => {
      const limit = k + 1 < starts.length ? starts[k + 1] : ms.length;
      let j = i;
      for (let x = i; x < limit; x++) if (back[x] || stops[x]) { j = x; break; }
      const prev = endings[endings.length - 1];
      const number = prev && prev.back && prev.j === i - 1 ? prev.number + 1 : 1;
      endings.push({ i, j, number, back: back[j], type: back[j] ? "stop" : stops[j] || "discontinue" });
    });
    for (const m of ms) for (const b of kids(m, "barline")) { for (const e of kids(b, "ending")) e.remove(); dropEmpty(b); }
    for (const e of endings) {
      const a = doc.createElement("ending"), z = doc.createElement("ending");
      a.setAttribute("number", String(e.number)); a.setAttribute("type", "start");
      z.setAttribute("number", String(e.number)); z.setAttribute("type", e.type);
      add(barline(ms[e.i], "left"), a);
      add(barline(ms[e.j], "right"), z);
    }
    changed = true;
  }
  return changed ? new XMLSerializer().serializeToString(doc) : xml;
}

// <tie> (for the sound) goes after <duration>, <tied> (for the drawing) in <notations>
function addTie(note, type) {
  const doc = note.ownerDocument;
  const tie = doc.createElement("tie"); tie.setAttribute("type", type);
  const dur = kids(note, "duration")[0];
  if (dur) dur.after(tie); else note.appendChild(tie);
  let notations = kids(note, "notations")[0];
  if (!notations) { notations = doc.createElement("notations"); note.appendChild(notations); }
  const tied = doc.createElement("tied"); tied.setAttribute("type", type);
  if (type === "stop") notations.prepend(tied); else notations.appendChild(tied);
}

// Length of measure i in divisions, from the time signature and divisions in force there
function measureDivisions(part, index) {
  let divisions = 1, beats = 4, beatType = 4;
  kids(part, "measure").slice(0, index + 1).forEach((m) => {
    m.querySelectorAll("attributes").forEach((a) => {
      if (text(a, "divisions")) divisions = +text(a, "divisions");
      if (text(a, "time beats")) { beats = +text(a, "time beats"); beatType = +text(a, "time beat-type"); }
    });
  });
  return { divs: Math.round(beats * 4 / beatType * divisions) };
}

// ---------- Pickup measure ----------
// Length in ticks of the first measure when it is a pickup: what the longest part writes in it, when that
// is shorter than its time signature (and the score has more than one measure); otherwise 0
function pickupLength(partEls) {
  let longest = 0, full = 0;
  for (const partEl of partEls) {
    const ms = kids(partEl, "measure");
    if (ms.length < 2) return 0;
    const m = ms[0];
    let divisions = 1, beats = 4, beatType = 4, pos = 0, max = 0, last = 0;
    m.querySelectorAll("attributes").forEach((a) => {
      if (text(a, "divisions")) divisions = +text(a, "divisions");
      if (text(a, "time beats")) { beats = +text(a, "time beats"); beatType = +text(a, "time beat-type"); }
    });
    full = Math.round(beats * 4 / beatType * PPQ);
    for (const el of Array.from(m.children)) {
      const name = el.localName;
      if (name === "backup") pos -= +(text(el, "duration") || 0);
      else if (name === "forward") { pos += +(text(el, "duration") || 0); max = Math.max(max, pos); }
      else if (name === "note") {
        if (el.querySelector("grace")) continue;
        // A whole-measure rest says nothing about the length
        if (el.querySelector("rest[measure='yes']")) return 0;
        const d = +(text(el, "duration") || 0);
        if (el.querySelector("chord")) { max = Math.max(max, last + d); continue; }
        last = pos; pos += d; max = Math.max(max, pos);
      }
    }
    longest = Math.max(longest, Math.round(max * PPQ / divisions));
  }
  return longest > 0 && longest < full ? longest : 0;
}

// ---------- MusicXML -> model ----------
export function parseScore(xml) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const partEls = Array.from(doc.querySelectorAll("score-partwise > part"));
  if (!partEls.length) throw new Error("No parts in the score");
  const model = { measures: [], parts: [], tracks: [], notes: [] };

  // A pickup (anacrusis): the first measure is shorter than its time signature in every part
  // (<measure implicit="yes">, or simply less written in it). It keeps its own length
  const pickupTicks = pickupLength(partEls);

  // Bar lines: from the time signatures of the first part
  let beats = 4, beatType = 4, fifths = 0, start = 0, ending = "";
  kids(partEls[0], "measure").forEach((m, i) => {
    // Repeat signs and endings (an ending runs from its start to its stop / discontinue)
    const bars = kids(m, "barline"), repeats = bars.flatMap((b) => kids(b, "repeat")), ends = bars.flatMap((b) => kids(b, "ending"));
    const fwd = repeats.some((r) => r.getAttribute("direction") === "forward");
    const back = repeats.some((r) => r.getAttribute("direction") === "backward");
    const st = ends.find((e) => e.getAttribute("type") === "start");
    if (st) ending = (st.getAttribute("number") || "1").trim();
    const inEnding = ending;
    if (ends.some((e) => e.getAttribute("type") !== "start")) ending = "";
    m.querySelectorAll("attributes").forEach((a) => {
      if (text(a, "time beats")) { beats = +text(a, "time beats"); beatType = +text(a, "time beat-type"); }
      if (text(a, "key fifths") != null) fifths = +text(a, "key fifths");
    });
    const full = Math.round(beats * 4 / beatType * PPQ);
    const pickup = i === 0 && pickupTicks > 0 && pickupTicks < full;
    const len = pickup ? pickupTicks : full;
    model.measures.push({ start, len, beats, beatType, fifths, src: i, flagged: false, fwd, back, ending: inEnding, ...(pickup ? { pickup: true } : {}) });
    start += len;
  });

  // Tracks, one per staff, in part / staff order (created before the notes so the order is fixed)
  const trackOf = {};
  partEls.forEach((partEl, p) => {
    let staves = 1;
    partEl.querySelectorAll("attributes staves").forEach((x) => { staves = Math.max(staves, +x.textContent || 1); });
    model.parts.push({ id: partEl.getAttribute("id") || "P" + (p + 1), staves, clefs: {} });
    for (let s = 1; s <= staves; s++) { trackOf[p + ":" + s] = model.tracks.length; model.tracks.push({ part: p, staff: s }); }
  });
  const track = (p, staff) => {
    const key = p + ":" + staff;
    if (trackOf[key] == null) { trackOf[key] = model.tracks.length; model.tracks.push({ part: p, staff }); }
    return trackOf[key];
  };

  partEls.forEach((partEl, p) => {
    const part = model.parts[p];
    let divisions = 1;
    const open = []; // tied notes waiting for their continuation
    kids(partEl, "measure").forEach((m, i) => {
      const meas = model.measures[i];
      if (!meas) return;
      let pos = 0, lastStart = 0, maxPos = 0;
      for (const el of Array.from(m.children)) {
        const name = el.localName;
        if (name === "attributes") {
          if (text(el, "divisions")) divisions = +text(el, "divisions");
          el.querySelectorAll("clef").forEach((c) => {
            const s = +(c.getAttribute("number") || 1);
            if (!part.clefs[s]) part.clefs[s] = { sign: text(c, "sign") || "G", line: +(text(c, "line") || 2), octave: +(text(c, "clef-octave-change") || 0) };
          });
        } else if (name === "backup") pos -= +(text(el, "duration") || 0);
        else if (name === "forward") { pos += +(text(el, "duration") || 0); maxPos = Math.max(maxPos, pos); }
        else if (name === "note") {
          if (el.querySelector("grace") || el.querySelector("cue")) continue;
          const dur = +(text(el, "duration") || 0);
          const isChord = !!el.querySelector("chord");
          const at = isChord ? lastStart : pos;
          if (!isChord) { lastStart = pos; pos += dur; maxPos = Math.max(maxPos, pos); }
          if (el.querySelector("rest") || !el.querySelector("pitch")) continue;
          const midi = (+(text(el, "pitch octave")) + 1) * 12 + STEP_PC[text(el, "pitch step")] + Math.round(+(text(el, "pitch alter") || 0));
          const t = track(p, +(text(el, "staff") || 1));
          const s = meas.start + Math.round(at * PPQ / divisions);
          const d = Math.max(1, Math.round(dur * PPQ / divisions));
          const ties = Array.from(el.querySelectorAll("tie, tied")).map((x) => x.getAttribute("type"));
          // Continuation of a tied note: lengthen the first note instead
          const prev = ties.includes("stop") && open.find((o) => o.track === t && o.midi === midi && Math.abs(o.start + o.dur - s) <= 1);
          if (prev) {
            prev.dur = s + d - prev.start;
            if (!ties.includes("start")) open.splice(open.indexOf(prev), 1);
            continue;
          }
          const note = { id: newId(), track: t, start: s, dur: d, midi, voice: +(text(el, "voice") || 1) };
          model.notes.push(note);
          if (ties.includes("start")) open.push(note);
        }
      }
      // A measure the reader got the wrong length of: show it to the user
      const actual = Math.round(maxPos * PPQ / divisions);
      if (maxPos > 0 && Math.abs(actual - meas.len) > 1 && !m.querySelector("multiple-rest")) meas.flagged = true;
    });
  });
  return model;
}

// ---------- model -> playback events ----------
// [start in quarters, length in quarters, MIDI note, track], sorted by start
export function modelEvents(model) {
  return model.notes.map((n) => [n.start / PPQ, n.dur / PPQ, n.midi, n.track]).sort((a, b) => a[0] - b[0] || a[2] - b[2]);
}

export const modelEnd = (model) => {
  const m = model.measures[model.measures.length - 1];
  return m ? m.start + m.len : 0;
};

// ---------- Measures ----------
export function measureAt(model, tick) {
  const ms = model.measures;
  let lo = 0, hi = ms.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (ms[mid].start <= tick) lo = mid; else hi = mid - 1; }
  return lo;
}

function relayout(model) {
  let s = 0;
  for (const m of model.measures) { m.start = s; s += m.len; }
}

// Insert an empty measure (same time signature and key) after measure i; later notes move back
export function insertMeasure(model, i) {
  const ref = model.measures[i];
  const at = ref.start + ref.len;
  model.measures.splice(i + 1, 0, { start: at, len: ref.pickup ? Math.round(ref.beats * 4 / ref.beatType * PPQ) : ref.len, beats: ref.beats, beatType: ref.beatType, fifths: ref.fifths, src: -1, flagged: false, fwd: false, back: false, ending: "" });
  for (const n of model.notes) if (n.start >= at) n.start += ref.len;
  relayout(model);
}

// Delete measure i and the notes that start in it; later notes move forward
export function deleteMeasure(model, i) {
  if (model.measures.length <= 1) return;
  const m = model.measures[i], end = m.start + m.len;
  model.notes = model.notes.filter((n) => n.start < m.start || n.start >= end);
  for (const n of model.notes) {
    if (n.start >= end) n.start -= m.len;
    else if (n.start + n.dur > m.start) n.dur = Math.max(1, Math.min(n.start + n.dur, m.start) - n.start); // cut at the deleted measure
  }
  model.measures.splice(i, 1);
  relayout(model);
}

// ---------- model -> MusicXML ----------
// Note values in ticks: [ticks, type, dots, triplet]
const VALUES = [
  [96, "whole", 0, false], [72, "half", 1, false], [48, "half", 0, false], [36, "quarter", 1, false],
  [32, "half", 0, true], [24, "quarter", 0, false], [18, "eighth", 1, false], [16, "quarter", 0, true],
  [12, "eighth", 0, false], [9, "16th", 1, false], [8, "eighth", 0, true], [6, "16th", 0, false],
  [4, "16th", 0, true], [3, "32nd", 0, false], [2, "32nd", 0, true],
];
// Split a length into values that can be written (tied together)
export function splitValues(d) {
  const out = [];
  while (d >= 2) {
    const binary = d % 3 === 0;
    const v = VALUES.find((x) => x[0] <= d && (binary ? !x[3] : true) && (binary || d - x[0] === 0 || d - x[0] >= 2));
    if (!v) break;
    out.push(v);
    d -= v[0];
  }
  if (!out.length) out.push(VALUES[VALUES.length - 1]);
  return out;
}

const SHARP_NAMES = [["C", 0], ["C", 1], ["D", 0], ["D", 1], ["E", 0], ["F", 0], ["F", 1], ["G", 0], ["G", 1], ["A", 0], ["A", 1], ["B", 0]];
const FLAT_NAMES = [["C", 0], ["D", -1], ["D", 0], ["E", -1], ["E", 0], ["F", 0], ["G", -1], ["G", 0], ["A", -1], ["A", 0], ["B", -1], ["B", 0]];
function spell(midi, fifths) {
  const [step, alter] = (fifths < 0 ? FLAT_NAMES : SHARP_NAMES)[((midi % 12) + 12) % 12];
  // B# / Cb are never needed with these tables, so the octave is simply midi / 12
  return { step, alter, octave: Math.floor(midi / 12) - 1 };
}

function noteXml({ midi, ticks, value, chord, tieStart, tieStop, voice, staff, fifths, rest, measureRest }) {
  const [, type, dots, triplet] = value;
  let x = "<note>";
  if (chord) x += "<chord/>";
  if (rest) x += measureRest ? '<rest measure="yes"/>' : "<rest/>";
  else { const p = spell(midi, fifths); x += `<pitch><step>${p.step}</step>${p.alter ? `<alter>${p.alter}</alter>` : ""}<octave>${p.octave}</octave></pitch>`; }
  x += `<duration>${ticks}</duration>`;
  if (tieStop) x += '<tie type="stop"/>';
  if (tieStart) x += '<tie type="start"/>';
  x += `<voice>${voice}</voice>`;
  if (!measureRest) x += `<type>${type}</type>` + "<dot/>".repeat(dots);
  if (triplet) x += "<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>";
  x += `<staff>${staff}</staff>`;
  if (tieStart || tieStop) x += `<notations>${tieStop ? '<tied type="stop"/>' : ""}${tieStart ? '<tied type="start"/>' : ""}</notations>`;
  return x + "</note>";
}

// Writes the model back as MusicXML. The header, part list and part ids, and each source
// measure's bar lines (repeats, endings) and line breaks are kept from the source XML.
// Lyrics, slurs, articulations and other markings are not kept.
// A bar line of a measure: what the source XML has there (double bar, fermata …), with the repeat
// signs and endings of the model (the user can change them in the editor)
function barlineXml(ms, i, src, side) {
  const m = ms[i], prev = ms[i - 1], next = ms[i + 1];
  let b = src && kids(src, "barline").find((x) => (x.getAttribute("location") || "right") === side);
  if (b) {
    b = b.cloneNode(true);
    const hadRepeat = kids(b, "repeat").length > 0;
    for (const c of [...kids(b, "repeat"), ...kids(b, "ending")]) c.remove();
    if (hadRepeat) for (const c of kids(b, "bar-style")) c.remove();
  }
  const make = () => { const x = new DOMParser().parseFromString(`<barline location="${side}"/>`, "application/xml").documentElement; return x; };
  const add = (name, attrs, textValue) => {
    b = b || make();
    const el = b.ownerDocument.createElement(name);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (textValue) el.textContent = textValue;
    if (name === "bar-style") b.insertBefore(el, b.firstChild); else b.appendChild(el);
  };
  const ending = m.ending || "";
  if (side === "left") {
    if (m.fwd) add("bar-style", {}, "heavy-light");
    if (ending && (!prev || prev.ending !== ending || prev.back)) add("ending", { number: ending, type: "start" });
    if (m.fwd) add("repeat", { direction: "forward" });
  } else {
    if (m.back) { for (const c of kids(b || make(), "bar-style")) c.remove(); add("bar-style", {}, "light-heavy"); }
    if (ending && (!next || next.ending !== ending || m.back)) add("ending", { number: ending, type: m.back ? "stop" : "discontinue" });
    if (m.back) add("repeat", { direction: "backward" });
  }
  return b && b.children.length ? new XMLSerializer().serializeToString(b) : "";
}

export function buildXml(model, sourceXml, tempo) {
  const doc = new DOMParser().parseFromString(sourceXml, "application/xml");
  const partEls = Array.from(doc.querySelectorAll("score-partwise > part"));
  model.parts.forEach((part, p) => {
    const partEl = partEls[p];
    if (!partEl) return;
    const srcMeasures = kids(partEl, "measure");
    const tracks = model.tracks.map((tr, i) => ({ ...tr, i })).filter((tr) => tr.part === p);
    let xml = "";
    let prev = null;
    model.measures.forEach((meas, mi) => {
      const src = meas.src >= 0 ? srcMeasures[meas.src] : null;
      let body = "";
      if (src) src.querySelectorAll(":scope > print").forEach((pr) => { body += new XMLSerializer().serializeToString(pr); });
      // Attributes at the start and wherever the time signature or key changes
      if (!prev || prev.beats !== meas.beats || prev.beatType !== meas.beatType || prev.fifths !== meas.fifths) {
        body += "<attributes>";
        if (!prev) body += `<divisions>${PPQ}</divisions>`;
        body += `<key><fifths>${meas.fifths}</fifths></key><time><beats>${meas.beats}</beats><beat-type>${meas.beatType}</beat-type></time>`;
        if (!prev) {
          if (part.staves > 1) body += `<staves>${part.staves}</staves>`;
          for (let s = 1; s <= part.staves; s++) {
            const c = part.clefs[s] || (s === 1 ? { sign: "G", line: 2 } : { sign: "F", line: 4 });
            body += `<clef number="${s}"><sign>${c.sign}</sign><line>${c.line}</line>${c.octave ? `<clef-octave-change>${c.octave}</clef-octave-change>` : ""}</clef>`;
          }
        }
        body += "</attributes>";
      }
      if (mi === 0 && p === 0 && tempo) {
        body += `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${Math.round(tempo)}</per-minute></metronome></direction-type><sound tempo="${Math.round(tempo)}"/></direction>`;
      }
      body += barlineXml(model.measures, mi, src, "left");
      const mStart = meas.start, mEnd = meas.start + meas.len;
      let wroteAny = false;
      tracks.forEach((tr) => {
        const staff = tr.staff;
        // The part of each note that falls in this measure
        const segs = model.notes
          .filter((n) => n.track === tr.i && n.start < mEnd && n.start + n.dur > mStart)
          .map((n) => {
            const s = Math.max(n.start, mStart), e = Math.min(n.start + n.dur, mEnd);
            return { midi: n.midi, start: s - mStart, dur: e - s, tieStop: n.start < mStart, tieStart: n.start + n.dur > mEnd };
          })
          .filter((s) => s.dur >= 2)
          .sort((a, b) => a.start - b.start || b.dur - a.dur || b.midi - a.midi);
        // Group into chords (same start and length), then put the chords into voices that do not overlap
        const chords = [];
        for (const s of segs) {
          const c = chords.find((x) => x.start === s.start && x.dur === s.dur);
          if (c) c.notes.push(s); else chords.push({ start: s.start, dur: s.dur, notes: [s] });
        }
        const voices = [];
        for (const c of chords) {
          let v = voices.find((x) => x.end <= c.start);
          if (!v) { if (voices.length >= 4) continue; v = { end: 0, chords: [] }; voices.push(v); }
          v.chords.push(c); v.end = c.start + c.dur;
        }
        if (!voices.length) voices.push({ end: 0, chords: [] });
        voices.forEach((v, vi) => {
          const voiceNo = (staff - 1) * 4 + vi + 1;
          if (wroteAny) body += `<backup><duration>${meas.len}</duration></backup>`;
          wroteAny = true;
          let at = 0;
          const gap = (to) => {
            if (to <= at) return;
            if (vi === 0) {
              if (at === 0 && to === meas.len && !meas.pickup) body += noteXml({ rest: true, measureRest: true, ticks: meas.len, value: VALUES[0], voice: voiceNo, staff });
              else for (const val of splitValues(to - at)) body += noteXml({ rest: true, ticks: val[0], value: val, voice: voiceNo, staff });
            } else body += `<forward><duration>${to - at}</duration><voice>${voiceNo}</voice><staff>${staff}</staff></forward>`;
            at = to;
          };
          for (const c of v.chords) {
            gap(c.start);
            const pieces = splitValues(c.dur);
            pieces.forEach((val, k) => {
              c.notes.forEach((n, j) => {
                body += noteXml({
                  midi: n.midi, ticks: val[0], value: val, chord: j > 0, voice: voiceNo, staff, fifths: meas.fifths,
                  tieStop: k > 0 || n.tieStop, tieStart: k < pieces.length - 1 || n.tieStart,
                });
              });
            });
            at = c.start + c.dur;
          }
          gap(meas.len);
        });
      });
      body += barlineXml(model.measures, mi, src, "right");
      // A pickup is measure 0 (implicit), so the numbers match the printed ones
      const pickupFirst = model.measures[0] && model.measures[0].pickup;
      xml += `<measure number="${pickupFirst ? mi : mi + 1}"${meas.pickup ? ' implicit="yes"' : ""}>${body}</measure>`;
      prev = meas;
    });
    partEl.innerHTML = xml;
  });
  // The 3 over the triplets (without it they look like plain notes)
  return addTupletBrackets(new XMLSerializer().serializeToString(doc));
}

// ---------- Transposition ----------
// Moves every note (and chord symbol) by a number of semitones and changes the key signatures to
// match. The notes keep their spelling relative to the key (in C -> D, F# becomes G#, not Ab), and
// everything else in the file (lyrics, slurs, dynamics, layout) is kept as it is.
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const NATURAL = [0, 2, 4, 5, 7, 9, 11];
// Letter (0 = C … 6 = B) of the major key with this many sharps (+) or flats (-)
const tonicLetter = (fifths) => (((fifths * 4) % 7) + 7) % 7;

export function transposedFifths(fifths, semis) {
  let f = (((fifths + 7 * semis) % 12) + 12) % 12; // 0 … 11
  if (f > 6) f -= 12;                                // -5 … 6: as few accidentals as possible
  if (f === 6 && fifths < 0) f = -6;                 // from a flat key, Gb rather than F#
  return f;
}

// The spelling of a pitch moved by semis, with its letter moved by shift (0 … 6) letters
function respell(step, alter, octave, semis, shift) {
  const li = LETTERS.indexOf(step);
  if (li < 0) return null;
  const midi = (octave + 1) * 12 + NATURAL[li] + alter + semis;
  const nl = (li + shift) % 7;
  let best = null;
  for (let o = Math.floor(midi / 12) - 2; o <= Math.floor(midi / 12) + 1; o++) {
    const a = midi - ((o + 1) * 12 + NATURAL[nl]);
    if (Math.abs(a) <= 2 && (!best || Math.abs(a) < Math.abs(best.alter))) best = { step: LETTERS[nl], alter: a, octave: o };
  }
  return best || spell(midi, semis >= 0 ? 1 : -1);
}

function setChild(parent, name, value, before) {
  let el = kids(parent, name)[0];
  if (value == null) { if (el) el.remove(); return; }
  if (!el) {
    el = parent.ownerDocument.createElement(name);
    const ref = before && kids(parent, before)[0];
    if (ref) parent.insertBefore(el, ref); else parent.appendChild(el);
  }
  el.textContent = String(value);
}

export function transposeXml(xml, semis) {
  semis = Math.round(+semis || 0);
  if (!semis) return xml;
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  for (const part of Array.from(doc.querySelectorAll("score-partwise > part"))) {
    if (part.querySelector("clef > sign") && text(part, "clef > sign") === "percussion") continue;
    let shift = (tonicLetter(transposedFifths(0, semis)) + 7) % 7; // no key signature: as in C major
    for (const el of Array.from(part.querySelectorAll("key, note, harmony"))) {
      if (el.localName === "key") {
        const f = el.querySelector("fifths");
        if (!f) continue;
        const old = +f.textContent || 0, nf = transposedFifths(old, semis);
        f.textContent = String(nf);
        // A minor key's mode does not change; only the number of sharps / flats does
        shift = (tonicLetter(nf) - tonicLetter(old) + 7) % 7;
      } else if (el.localName === "note") {
        const p = kids(el, "pitch")[0];
        if (!p) continue;
        const r = respell(text(p, "step"), Math.round(+(text(p, "alter") || 0)), +(text(p, "octave") || 4), semis, shift);
        if (!r) continue;
        setChild(p, "step", r.step);
        setChild(p, "alter", r.alter || null, "octave");
        setChild(p, "octave", r.octave);
        // The printed accidental was for the old pitch; the score display works it out again
        kids(el, "accidental").forEach((a) => a.remove());
      } else {
        for (const [box, stepName, alterName] of [["root", "root-step", "root-alter"], ["bass", "bass-step", "bass-alter"]]) {
          const b = kids(el, box)[0];
          if (!b || !text(b, stepName)) continue;
          const r = respell(text(b, stepName), Math.round(+(text(b, alterName) || 0)), 4, semis, shift);
          if (!r) continue;
          setChild(b, stepName, r.step);
          setChild(b, alterName, r.alter || null);
        }
      }
    }
  }
  return new XMLSerializer().serializeToString(doc);
}

// ---------- Title ----------
// The title written in the file (work title, or movement title), or "" when there is none
export function scoreTitle(xml) {
  const m = /<work-title>([^<]*)<\/work-title>/.exec(xml) || /<movement-title>([^<]*)<\/movement-title>/.exec(xml);
  if (!m) return "";
  const box = new DOMParser().parseFromString("<t>" + m[1] + "</t>", "application/xml");
  return (box.documentElement.textContent || "").replace(/\s+/g, " ").trim().slice(0, 200);
}

// Writes the title into the file (work title, and the movement title when there is one)
export function withTitle(xml, title) {
  title = String(title || "").trim();
  if (!title) return xml;
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const root = doc.documentElement;
  let work = kids(root, "work")[0];
  if (!work) { work = doc.createElement("work"); root.insertBefore(work, root.firstElementChild); }
  setChild(work, "work-title", title);
  const mt = kids(root, "movement-title")[0];
  if (mt) mt.textContent = title;
  return new XMLSerializer().serializeToString(doc);
}
