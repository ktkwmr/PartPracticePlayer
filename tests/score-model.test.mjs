// Unit tests for public/partpracticeplayer/score-model.mjs (MusicXML <-> note list).
// Run: npm install && npm test
// The module uses the browser's DOMParser / XMLSerializer; jsdom provides them here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const { window } = new JSDOM("");
globalThis.DOMParser = window.DOMParser;
globalThis.XMLSerializer = window.XMLSerializer;
const SM = await import("../public/partpracticeplayer/score-model.mjs");

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
const key = (model) => model.notes.map((n) => [n.track, n.start, n.dur, n.midi].join(",")).sort().join(";");

// Scores used in the tests: single melody, 3/4 waltz, and a grand staff
const SCORES = ["twinkle.musicxml", "waltz.musicxml", "piano.musicxml"];

for (const name of SCORES) {
  test(`${name}: read -> write -> read keeps every note and measure`, () => {
    const xml = fixture(name);
    const a = SM.parseScore(xml);
    assert.ok(a.notes.length > 0, "has notes");
    assert.ok(a.measures.length > 0, "has measures");
    assert.equal(a.measures.filter((m) => m.flagged).length, 0, "no measure is flagged as too long / short");
    const out = SM.buildXml(a, xml, 100);
    assert.match(out, /<score-partwise/);
    const b = SM.parseScore(out);
    assert.equal(b.measures.length, a.measures.length);
    assert.equal(key(b), key(a));
    assert.match(out, /<sound tempo="100"/, "tempo is written");
  });
}

test("piano.musicxml: the grand staff gives two tracks", () => {
  const m = SM.parseScore(fixture("piano.musicxml"));
  assert.equal(m.tracks.length, 2);
  assert.deepEqual(new Set(m.notes.map((n) => n.track)), new Set([0, 1]));
});

test("measures follow the time signature", () => {
  const m = SM.parseScore(fixture("waltz.musicxml"));
  assert.equal(m.measures[0].beats, 3);
  assert.equal(m.measures[0].len, 3 * SM.PPQ);
  m.measures.forEach((x, i) => { if (i) assert.equal(x.start, m.measures[i - 1].start + m.measures[i - 1].len); });
});

test("edited notes are written and read back", () => {
  const xml = fixture("twinkle.musicxml");
  const m = SM.parseScore(xml);
  // Move the first note up a tone, add a dotted eighth and a triplet quarter, change a length
  m.notes[0].midi += 2;
  m.notes.push({ id: SM.newId(), track: 0, start: SM.PPQ * 4, dur: 18, midi: 79 });
  m.notes.push({ id: SM.newId(), track: 0, start: SM.PPQ * 8, dur: 16, midi: 81 });
  m.notes[1].dur = SM.PPQ * 3; // crosses the bar line: written as tied notes
  const b = SM.parseScore(SM.buildXml(m, xml, null));
  assert.equal(key(b), key(m));
});

test("insertMeasure / deleteMeasure move the later notes", () => {
  const m = SM.parseScore(fixture("twinkle.musicxml"));
  const n = m.measures.length, len = m.measures[0].len;
  const later = m.notes.filter((x) => x.start >= len).map((x) => x.start);
  SM.insertMeasure(m, 0);
  assert.equal(m.measures.length, n + 1);
  assert.deepEqual(m.notes.filter((x) => x.start >= 2 * len).map((x) => x.start), later.map((s) => s + len));
  SM.deleteMeasure(m, 1);
  assert.equal(m.measures.length, n);
  assert.deepEqual(m.notes.filter((x) => x.start >= len).map((x) => x.start), later);
  assert.equal(SM.modelEnd(m), m.measures.reduce((s, x) => s + x.len, 0));
});

test("measureAt finds the measure of a tick", () => {
  const m = SM.parseScore(fixture("waltz.musicxml"));
  assert.equal(SM.measureAt(m, 0), 0);
  assert.equal(SM.measureAt(m, m.measures[2].start), 2);
  assert.equal(SM.measureAt(m, m.measures[2].start + 1), 2);
});

test("splitValues writes any length as notes that add up to it", () => {
  for (let d = 2; d <= 4 * 96; d++) {
    const parts = SM.splitValues(d);
    const sum = parts.reduce((s, v) => s + v[0], 0);
    assert.ok(Math.abs(sum - d) <= 1, `length ${d}: ${sum}`);
  }
  assert.deepEqual(SM.splitValues(36).map((v) => v[1] + ".".repeat(v[2])), ["quarter."]);
  assert.deepEqual(SM.splitValues(120).map((v) => v[0]), [96, 24]);
});

test("modelEvents are sorted and in quarter notes", () => {
  const m = SM.parseScore(fixture("piano.musicxml"));
  const ev = SM.modelEvents(m);
  assert.equal(ev.length, m.notes.length);
  for (let i = 1; i < ev.length; i++) assert.ok(ev[i][0] >= ev[i - 1][0]);
  assert.equal(ev[0][0], 0);
});

test("expandMultiRests turns a multi-measure rest into that many measures", () => {
  const xml = `<?xml version="1.0"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>M</part-name></score-part></part-list>
<part id="P1">
<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef><measure-style><multiple-rest>3</multiple-rest></measure-style></attributes><note><rest measure="yes"/><duration>4</duration></note></measure>
<measure number="2"><note><pitch><step>C</step><octave>5</octave></pitch><duration>4</duration><type>whole</type></note></measure>
</part></score-partwise>`;
  const before = SM.parseScore(xml);
  const after = SM.parseScore(SM.expandMultiRests(xml));
  assert.equal(before.measures.length, 2);
  assert.equal(after.measures.length, 4);
  assert.equal(after.notes[0].start, 3 * 4 * SM.PPQ);
  assert.equal(after.notes[0].midi, 72);
});

test("a score with no notes or a non-MusicXML file does not crash", () => {
  assert.doesNotThrow(() => SM.expandMultiRests("<foo/>"));
});

// ---------- Transposition ----------
const pitches = (xml) => SM.parseScore(xml).notes.map((n) => n.midi);
const one = (key, notes) => `<?xml version="1.0"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>M</part-name></score-part></part-list>
<part id="P1"><measure number="1"><attributes><divisions>1</divisions>${key == null ? "" : `<key><fifths>${key}</fifths></key>`}<time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>
${notes.map(([s, a, o]) => `<note><pitch><step>${s}</step>${a ? `<alter>${a}</alter>` : ""}<octave>${o}</octave></pitch><duration>1</duration>${a ? "<accidental>sharp</accidental>" : ""}<type>quarter</type></note>`).join("")}
</measure></part></score-partwise>`;
const spelled = (xml) => Array.from(new DOMParser().parseFromString(xml, "application/xml").querySelectorAll("note pitch"))
  .map((p) => p.querySelector("step").textContent + (+(p.querySelector("alter") || { textContent: 0 }).textContent || "") + p.querySelector("octave").textContent);

for (const name of SCORES) {
  for (const semis of [-5, 2, 7, 12]) {
    test(`${name}: transposing by ${semis} moves every note by ${semis} semitones`, () => {
      const xml = fixture(name);
      const out = SM.transposeXml(xml, semis);
      assert.deepEqual(pitches(out), pitches(xml).map((m) => m + semis));
    });
  }
}

test("transposeXml: 0 returns the same file", () => {
  const xml = fixture("twinkle.musicxml");
  assert.equal(SM.transposeXml(xml, 0), xml);
});

test("transposeXml: the key signature follows, and notes keep their spelling in the key", () => {
  // C major: C E F# G  -> up a major 2nd: D major, D F# G# A
  const out = SM.transposeXml(one(0, [["C", 0, 4], ["E", 0, 4], ["F", 1, 4], ["G", 0, 4]]), 2);
  assert.match(out, /<fifths>2<\/fifths>/);
  assert.deepEqual(spelled(out), ["D4", "F14", "G14", "A4"]);
  assert.doesNotMatch(out, /<accidental>/, "printed accidentals are left to the display");
});

test("transposeXml: flat keys stay on the flat side", () => {
  // F major (1 flat), B flat -> down a semitone: E major (4 sharps), A
  const down = SM.transposeXml(one(-1, [["B", -1, 4]]), -1);
  assert.match(down, /<fifths>4<\/fifths>/);
  assert.deepEqual(spelled(down), ["A4"]);
  // E flat major (3 flats) up 3 semitones: G flat major (6 flats), not F sharp
  const up = SM.transposeXml(one(-3, [["E", -1, 4]]), 3);
  assert.match(up, /<fifths>-6<\/fifths>/);
  assert.deepEqual(spelled(up), ["G-14"]);
  // Octave: across B -> C the octave number changes
  assert.deepEqual(spelled(SM.transposeXml(one(0, [["B", 0, 4]]), 1)), ["C5"]);
});

test("transposedFifths keeps the number of accidentals small", () => {
  assert.equal(SM.transposedFifths(0, 1), -5);  // C -> Db
  assert.equal(SM.transposedFifths(0, 6), 6);   // C -> F#
  assert.equal(SM.transposedFifths(-1, 1), -6); // F -> Gb
  assert.equal(SM.transposedFifths(2, -2), 0);  // D -> C
});

// ---------- Title ----------
test("scoreTitle / withTitle", () => {
  assert.equal(SM.scoreTitle(fixture("piano.musicxml")), "Piano Duet Line (test)");
  const noTitle = one(0, [["C", 0, 4]]);
  assert.equal(SM.scoreTitle(noTitle), "");
  const out = SM.withTitle(noTitle, "Ode & Joy <1>");
  assert.equal(SM.scoreTitle(out), "Ode & Joy <1>");
  assert.match(out, /<score-partwise[^>]*><work><work-title>/, "work comes first");
  assert.deepEqual(pitches(out), pitches(noTitle));
});

// homr has no tie symbol: a tie comes out as a slur (stop written before start on a middle note)
const homrNote = (step, octave, dur, slurs, { alter, chord, staff = 1 } = {}) =>
  `<note>${chord ? "<chord/>" : ""}<pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ""}<octave>${octave}</octave></pitch><type>quarter</type><duration>${dur}</duration><staff>${staff}</staff><voice>1</voice>` +
  `<notations>${slurs.map((t) => `<slur type="${t}" number="${staff}"/>`).join("")}</notations></note>`;
const homrScore = (...measures) => `<?xml version="1.0"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>M</part-name></score-part></part-list><part id="P1">` +
  measures.map((m, i) => `<measure number="${i + 1}">${i === 0 ? "<attributes><divisions>2</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>" : ""}${m}</measure>`).join("") + `</part></score-partwise>`;

test("slursToTies turns a slur between two notes of the same pitch into a tie", () => {
  const xml = homrScore(
    homrNote("E", 4, 4, []) + homrNote("C", 5, 4, ["start"]),
    homrNote("C", 5, 4, ["stop"]) + homrNote("D", 5, 4, []),
  );
  const out = SM.slursToTies(xml);
  assert.doesNotMatch(out, /<slur/);
  assert.match(out, /<tie type="start"\/>/);
  assert.match(out, /<tied type="stop"\/>/);
  const m = SM.parseScore(out);
  assert.deepEqual(m.notes.map((n) => [n.start, n.dur, n.midi]), [[0, 48, 64], [48, 96, 72], [144, 48, 74]]);
});

test("slursToTies joins a chain of tied notes and keeps the first note's accidental", () => {
  const xml = homrScore(
    homrNote("F", 4, 2, ["start"], { alter: 1 }) + homrNote("F", 4, 2, ["stop", "start"]) + homrNote("F", 4, 4, ["stop"]),
  );
  const m = SM.parseScore(SM.slursToTies(xml));
  assert.deepEqual(m.notes.map((n) => [n.start, n.dur, n.midi]), [[0, 96, 66]]);
});

test("slursToTies leaves real slurs alone", () => {
  // Different pitches, and a slur over several notes that starts and ends on the same pitch
  const xml = homrScore(
    homrNote("C", 5, 4, ["start"]) + homrNote("D", 5, 4, ["stop"]),
    homrNote("E", 5, 2, ["start"]) + homrNote("D", 5, 2, []) + homrNote("E", 5, 4, ["stop"]),
  );
  assert.equal(SM.slursToTies(xml), xml);
});

test("slursToTies ties only the matching notes of a chord", () => {
  const xml = homrScore(
    homrNote("C", 4, 4, ["start"]) + homrNote("E", 4, 4, ["start"], { chord: true }) +
    homrNote("C", 4, 4, ["stop"]) + homrNote("G", 4, 4, ["stop"], { chord: true }),
  );
  const m = SM.parseScore(SM.slursToTies(xml));
  assert.deepEqual(m.notes.map((n) => [n.start, n.dur, n.midi]).sort((a, b) => a[2] - b[2]), [[0, 96, 60], [0, 48, 64], [48, 48, 67]]);
});

// homr sometimes reads a 16th as a triplet 16th (time-modification 3:2, no <tuplet> bracket)
const tupNote = (step, type, dur, { tm, bracket, voice = 1, staff = 1 } = {}) =>
  `<note><pitch><step>${step}</step><octave>5</octave></pitch><duration>${dur}</duration><voice>${voice}</voice><type>${type}</type>` +
  (tm ? "<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>" : "") +
  `<staff>${staff}</staff>${bracket ? `<notations><tuplet type="${bracket}"/></notations>` : ""}</note>`;
const tupScore = (...measures) => `<?xml version="1.0"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>M</part-name></score-part></part-list><part id="P1">` +
  measures.map((m, i) => `<measure number="${i + 1}">${i === 0 ? "<attributes><divisions>12</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number=\"1\"><sign>G</sign><line>2</line></clef><clef number=\"2\"><sign>F</sign><line>4</line></clef></attributes>" : ""}${m}</measure>`).join("") + `</part></score-partwise>`;
const bass = `<backup><duration>48</duration></backup><note><pitch><step>C</step><octave>3</octave></pitch><duration>48</duration><voice>5</voice><type>whole</type><staff>2</staff></note>`;

test("fixStrayTuplets makes stray triplet notes plain when that fills the measure", () => {
  // 16th(triplet) + dotted 8th + half + 16th(triplet) 16th(triplet) + 8th = 45 of 48
  const xml = tupScore(
    tupNote("G", "16th", 2, { tm: true }) + tupNote("G", "eighth", 9) + tupNote("E", "half", 24) +
    tupNote("E", "16th", 2, { tm: true }) + tupNote("D", "16th", 2, { tm: true }) + tupNote("C", "eighth", 6) + bass,
  );
  const out = SM.fixStrayTuplets(xml);
  assert.doesNotMatch(out, /time-modification/);
  const m = SM.parseScore(out);
  assert.equal(m.measures[0].flagged, false);
  const top = m.notes.filter((n) => n.track === 0).map((n) => [n.start, n.dur]);
  assert.deepEqual(top, [[0, 6], [6, 18], [24, 48], [72, 6], [78, 6], [84, 12]]);
});

test("fixStrayTuplets keeps real triplets and measures it cannot fix", () => {
  // A full bracketed triplet of 8ths
  const real = tupScore(
    tupNote("C", "eighth", 4, { tm: true, bracket: "start" }) + tupNote("D", "eighth", 4, { tm: true }) + tupNote("E", "eighth", 4, { tm: true, bracket: "stop" }) +
    tupNote("F", "quarter", 12) + tupNote("G", "half", 24),
  );
  assert.equal(SM.fixStrayTuplets(real), real);
  // Making the triplets plain would overfill the measure (47 -> 51)
  const over = tupScore(
    tupNote("E", "eighth", 6) + tupNote("E", "eighth", 6) + tupNote("E", "eighth", 6) + tupNote("D", "eighth", 6) +
    tupNote("E", "16th", 3) + tupNote("D", "eighth", 4, { tm: true }) + tupNote("C", "eighth", 4, { tm: true }) + tupNote("C", "eighth", 12),
  );
  assert.equal(SM.fixStrayTuplets(over), over);
  // A full measure is left as it is
  const full = tupScore(tupNote("C", "16th", 2, { tm: true }) + tupNote("C", "16th", 4) + tupNote("C", "half", 42));
  assert.equal(SM.fixStrayTuplets(full), full);
});

// homr sometimes misses a <backup> when it goes back to the other staff: the note is put
// after the long note of the other staff, past the bar line (first measure of a test photo)
const back = (d) => `<backup><duration>${d}</duration></backup>`;
const bassNote = (step, type, dur) => tupNote(step, type, dur, { voice: 5, staff: 2 });

test("fixVoiceOverflow moves a note put past the bar line back into its gap", () => {
  // divisions 12: treble 8th 8th 8th 8th 8th | quarter rest | 8th; bass 8th 8th quarter | 8th 8th quarter.
  // The last treble 8th should start at 42, but comes after the bass quarter (36-48) at 48.
  const xml = tupScore(
    tupNote("F", "eighth", 6) + back(6) + bassNote("D", "eighth", 6) + tupNote("E", "eighth", 6) + back(6) + bassNote("F", "eighth", 6) +
    tupNote("F", "eighth", 6) + back(6) + bassNote("A", "quarter", 12) + back(6) + tupNote("G", "eighth", 6) +
    tupNote("A", "eighth", 6) + back(6) + bassNote("A", "eighth", 6) +
    `<note><rest/><duration>12</duration><voice>1</voice><type>quarter</type><staff>1</staff></note>` + back(12) +
    bassNote("C", "eighth", 6) + bassNote("E", "quarter", 12) + `<direction><direction-type><words>x</words></direction-type></direction>` +
    tupNote("C", "eighth", 6) + `<barline location="right"><bar-style>light-heavy</bar-style></barline>`,
  );
  assert.equal(SM.parseScore(xml).measures[0].flagged, true);
  const out = SM.fixVoiceOverflow(xml);
  const m = SM.parseScore(out);
  assert.equal(m.measures[0].flagged, false);
  const top = m.notes.filter((n) => n.track === 0).map((n) => [n.start, n.dur]);
  assert.deepEqual(top, [[0, 12], [12, 12], [24, 12], [36, 12], [48, 12], [84, 12]]);
  const low = m.notes.filter((n) => n.track === 1).map((n) => [n.start, n.dur]);
  assert.deepEqual(low, [[0, 12], [12, 12], [24, 24], [48, 12], [60, 12], [72, 24]]);
  // The direction stays with its note and the bar line at the end
  assert.match(out, /<\/direction><note><pitch><step>C<\/step><octave>5/);
  assert.match(out, /<barline[^>]*>.*<\/barline><\/measure>/);
  // Nothing more to fix
  assert.equal(SM.fixVoiceOverflow(out), out);
});

test("fixVoiceOverflow fixes a measure with several missed backups", () => {
  // Measure 13 of a test photo (divisions 4): treble F E F E | F G(8th) A | rest(8th) E E | E E(dotted 8th),
  // bass eight 8ths. homr missed the backups after the G, the bass D and the dotted E.
  const n = (step, dur, voice = 1, staff = 1) => `<note><pitch><step>${step}</step><octave>${staff === 1 ? 4 : 3}</octave></pitch><duration>${dur}</duration><voice>${voice}</voice><staff>${staff}</staff></note>`;
  const b = (step) => n(step, 2, 5, 2);
  const r = `<note><rest/><duration>2</duration><voice>1</voice><staff>1</staff></note>`;
  const body = n("F", 1) + back(1) + b("D") + back(1) + n("E", 1) + n("F", 1) + back(1) + b("A") + back(1) + n("E", 1) +
    n("F", 1) + back(1) + b("F") + back(1) + n("G", 2) + b("D") + n("A", 1) + r + back(2) + b("C") +
    n("E", 1) + back(1) + b("G") + back(1) + n("E", 1) + n("E", 1) + back(1) + b("E") + back(1) + n("E", 3) + b("G");
  const xml = `<?xml version="1.0"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>M</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>4</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves></attributes>${body}</measure></part></score-partwise>`;
  assert.equal(SM.parseScore(xml).measures[0].flagged, true);
  const m = SM.parseScore(SM.fixVoiceOverflow(xml));
  assert.equal(m.measures[0].flagged, false);
  const at = (t) => m.notes.filter((x) => x.track === t).map((x) => [x.start / 6, x.dur / 6]);
  assert.deepEqual(at(0), [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 2], [7, 1], [10, 1], [11, 1], [12, 1], [13, 3]]);
  assert.deepEqual(at(1), [[0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 2], [14, 2]]);
});

test("fixVoiceOverflow drops a made-up rest and places a pushed voice", () => {
  // Measure 23 of a user's photo (divisions 4): treble E(dotted 8th) G(16th) G(dotted 8th) B(16th)
  // [F# B](dotted quarter) B A(16ths); bass [A E] A [A D] A [B F#] B [B F#](quarter). homr read the bass
  // 8th A after the first chord as a treble 8th rest + a bass 16th A and missed the backups around it.
  const n = (step, dur, voice = 1, staff = 1, chord = false) => `<note>${chord ? "<chord/>" : ""}<pitch><step>${step}</step><octave>${staff === 1 ? 4 : 2}</octave></pitch><duration>${dur}</duration><voice>${voice}</voice><staff>${staff}</staff></note>`;
  const b = (step, dur = 2, chord = false) => n(step, dur, 5, 2, chord);
  const r = `<note><rest/><duration>2</duration><voice>1</voice><staff>1</staff></note>`;
  const body = n("E", 3) + back(3) + b("E") + b("A", 2, true) + r + b("A", 1) + n("G", 1) + n("G", 3) + back(3) +
    b("D") + b("A", 2, true) + b("A") + n("B", 1) + n("F", 6) + n("B", 6, 1, 1, true) + back(6) +
    b("F") + b("B", 2, true) + b("B") + b("F", 4) + b("B", 4, true) + n("B", 1) + n("A", 1);
  const xml = `<?xml version="1.0"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>M</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>4</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves></attributes>${body}</measure></part></score-partwise>`;
  assert.equal(SM.parseScore(xml).measures[0].flagged, true);
  const out = SM.fixVoiceOverflow(xml);
  assert.equal((out.match(/<rest\/>/g) || []).length, 0);
  const m = SM.parseScore(out);
  assert.equal(m.measures[0].flagged, false);
  const at = (t) => m.notes.filter((x) => x.track === t).map((x) => [x.start / 6, x.dur / 6]);
  assert.deepEqual(at(0), [[0, 3], [3, 1], [4, 3], [7, 1], [8, 6], [8, 6], [14, 1], [15, 1]]);
  // The bass is a 16th short: its notes stay in order from the start, and the end of the measure is left empty
  assert.deepEqual(at(1), [[0, 2], [0, 2], [2, 1], [3, 2], [3, 2], [5, 2], [7, 2], [7, 2], [9, 2], [11, 4], [11, 4]]);
  assert.equal(SM.fixVoiceOverflow(out), out);
});

test("fixStaffShift moves an 8th put after the other voice's quarter back after its dotted quarter", () => {
  // Measure 2 of "Angels We Have Heard on High" (divisions 2): soprano C.(dotted quarter) B♭(8th) A(half),
  // alto G E F, in one staff; bass [G D] [C C] [F C]. homr put the B♭ after the alto's E (at 4 instead of 3),
  // so the half notes start at 5 and end past the bar line.
  const n = (step, dur, voice, staff = 1, chord = false) => `<note>${chord ? "<chord/>" : ""}<pitch><step>${step}</step><octave>${staff === 1 ? 4 : 3}</octave></pitch><duration>${dur}</duration><voice>${voice}</voice><staff>${staff}</staff></note>`;
  const body = n("G", 2, 1) + back(2) + n("C", 3, 2) + back(3) + n("G", 2, 5, 2) + n("D", 2, 5, 2, true) + n("E", 2, 1) + back(2) +
    n("C", 2, 5, 2) + n("C", 2, 5, 2, true) + n("B", 1, 1) + back(1) + n("F", 4, 5, 2) + n("C", 4, 5, 2, true) + back(3) +
    n("F", 4, 1) + n("A", 4, 1, 1, true);
  const xml = `<?xml version="1.0"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>M</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>2</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves></attributes>${body}</measure></part></score-partwise>`;
  assert.equal(SM.parseScore(xml).measures[0].flagged, true);
  assert.equal(SM.fixVoiceOverflow(xml), xml);
  const out = SM.fixStaffShift(xml);
  const m = SM.parseScore(out);
  assert.equal(m.measures[0].flagged, false);
  const at = (t) => m.notes.filter((x) => x.track === t).map((x) => [x.start / 12, x.dur / 12]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  assert.deepEqual(at(0), [[0, 2], [0, 3], [2, 2], [3, 1], [4, 4], [4, 4]]);
  assert.deepEqual(at(1), [[0, 2], [0, 2], [2, 2], [2, 2], [4, 4], [4, 4]]);
  // The B♭ follows the soprano's C in its voice
  assert.match(out, /<step>B<\/step><octave>4<\/octave><\/pitch><duration>1<\/duration><voice>2<\/voice>/);
  assert.equal(SM.fixStaffShift(out), out);
});

test("fixLineStartOctaves moves the first note of a line read an octave off", () => {
  // "Angels We Have Heard on High", m. 8 | 9 (a new line): soprano A G F | C(half, read C6) D C B♭ A
  const n = (step, oct, dur, alter = 0) => `<note><pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ""}<octave>${oct}</octave></pitch><duration>${dur}</duration><voice>1</voice><staff>1</staff></note>`;
  const head = `<attributes><divisions>2</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>`;
  const score = (sys) => `<?xml version="1.0"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>M</part-name></score-part></part-list><part id="P1">` +
    `<measure number="1">${head}${n("A", 4, 3)}${n("G", 4, 1)}${n("F", 4, 4)}</measure>` +
    `<measure number="2">${sys ? '<print new-system="yes"/>' : ""}${n("C", 6, 4)}${n("D", 5, 1)}${n("C", 5, 1)}${n("B", 4, 1, -1)}${n("A", 4, 1)}</measure></part></score-partwise>`;
  const out = SM.fixLineStartOctaves(score(true));
  assert.deepEqual(SM.parseScore(out).notes.map((x) => x.midi), [69, 67, 65, 72, 74, 72, 70, 69]);
  assert.equal(SM.fixLineStartOctaves(out), out);
  // Not at the start of a line: left alone
  assert.equal(SM.fixLineStartOctaves(score(false)), score(false));
});

const tupRest = (dur, { tm, voice = 1, staff = 1 } = {}) => `<note><rest/><duration>${dur}</duration><voice>${voice}</voice><type>quarter</type>` +
  (tm ? "<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>" : "") + `<staff>${staff}</staff></note>`;

test("fixPlainTriplets makes a quarter read as plain in a run of triplets a triplet quarter", () => {
  // Measure 1 of "Sanpo" (divisions 12): treble ┌3┐ quarter rest + 8th, then three 8th triplets; bass two halves.
  // homr read the rest as a plain quarter (12, not 8), so the treble is 52 long and the 2nd bass half starts at 28.
  const t = (step) => tupNote(step, "eighth", 4, { tm: true });
  const half = (step) => tupNote(step, "half", 24, { voice: 5, staff: 2 });
  const xml = tupScore(tupRest(12) + back(12) + half("C") + t("G") + t("C") + t("G") + t("C") + t("D") + back(4) + half("C") +
    t("G") + t("D") + t("E") + t("G") + t("E"));
  assert.equal(SM.parseScore(xml).measures[0].flagged, true);
  const out = SM.fixPlainTriplets(xml);
  const m = SM.parseScore(out);
  assert.equal(m.measures[0].flagged, false);
  assert.deepEqual(m.notes.filter((n) => n.track === 1).map((n) => [n.start, n.dur]), [[0, 48], [48, 48]]);
  assert.deepEqual(m.notes.filter((n) => n.track === 0).map((n) => n.start), [16, 24, 32, 40, 48, 56, 64, 72, 80, 88]);
  assert.match(out, /<rest\/><duration>8<\/duration><voice>1<\/voice><type>quarter<\/type><time-modification>/);
  assert.equal(SM.fixPlainTriplets(out), out);
  // A quarter that is plain (not next to a triplet 8th) is left alone, and so is a measure it would not fit
  const plain = tupScore(tupNote("C", "quarter", 12) + tupNote("D", "quarter", 12) + t("E") + t("F") + t("G") + tupNote("A", "quarter", 12) + bass);
  assert.equal(SM.fixPlainTriplets(plain), plain);
});

test("fixPlainTriplets keeps whole triplet groups when more plain notes could be shortened", () => {
  // Measure 19 of "Sanpo": treble ┌3┐ quarter rest + 8th chord twice, a plain quarter, three triplet 8ths; bass a whole.
  // homr read both rests as plain (56 of 48). The plain quarter before the triplet 8ths could also be shortened,
  // but only shortening the two rests leaves the triplets in whole quarter-8th groups.
  const t = (step) => tupNote(step, "eighth", 4, { tm: true });
  const xml = tupScore(tupRest(12) + t("F") + tupRest(12) + t("F") + tupNote("C", "quarter", 12) + t("B") + t("A") + t("A") + bass);
  const out = SM.fixPlainTriplets(xml);
  const m = SM.parseScore(out);
  assert.equal(m.measures[0].flagged, false);
  assert.deepEqual(m.notes.filter((n) => n.track === 0).map((n) => [n.start, n.dur]),
    [[16, 8], [40, 8], [48, 24], [72, 8], [80, 8], [88, 8]]);
  assert.equal((out.match(/<rest\/><duration>8<\/duration>/g) || []).length, 2);
});

test("fixPlainTriplets takes the notes of a staff together when the reader split them into two voices", () => {
  // Measure 11 of "Sanpo": bass ⌊3⌋ quarter-8th four times; treble two quarters and a half. homr read the 2nd
  // and 3rd bass quarters as plain and put the 4th, also plain, into a voice of its own.
  const q = (step, dur, voice = 5) => tupNote(step, "quarter", dur, { tm: dur === 8, voice, staff: 2 });
  const e = (step) => tupNote(step, "eighth", 4, { tm: true, voice: 5, staff: 2 });
  const xml = tupScore(tupNote("E", "quarter", 12) + back(12) + q("C", 8) + e("G") + tupNote("G", "quarter", 12) + back(12) +
    q("G", 12) + e("G") + tupNote("C", "half", 24) + back(24) + q("C", 12) + e("G") + back(4) + q("G", 12, 6) + back(8) + e("G"));
  assert.equal(SM.parseScore(xml).measures[0].flagged, true);
  const out = SM.fixPlainTriplets(xml);
  const m = SM.parseScore(out);
  assert.equal(m.measures[0].flagged, false);
  assert.deepEqual(m.notes.filter((n) => n.track === 1).map((n) => [n.start, n.dur]),
    [[0, 16], [16, 8], [24, 16], [40, 8], [48, 16], [64, 8], [72, 16], [88, 8]]);
  assert.deepEqual(m.notes.filter((n) => n.track === 0).map((n) => n.start), [0, 24, 48]);
  assert.doesNotMatch(out, /<voice>6<\/voice>/);
});

test("fixPlainTriplets: whole measures of triplets read as plain notes", () => {
  // Recorder score read on an iPhone, tenor: m. 1 twelve plain 8ths (72 of 48), m. 4 quarter + (quarter-8th) x3 (66 of 48)
  const e = (step) => tupNote(step, "eighth", 6), q = (step) => tupNote(step, "quarter", 12);
  const er = "<note><rest/><duration>6</duration><voice>1</voice><type>eighth</type><staff>1</staff></note>";
  const t = (step) => tupNote(step, "eighth", 4, { tm: true });
  const xml = tupScore(e("C") + er + e("C").repeat(5) + er + e("C").repeat(4) + bass,
    q("B") + q("D") + e("C") + q("B") + e("A") + q("G") + e("B") + bass,
    t("C") + t("C") + t("C") + q("D") + q("E") + q("F") + bass);
  const out = SM.addTupletBrackets(SM.fixPlainTriplets(xml)), m = SM.parseScore(out);
  assert.deepEqual(m.measures.map((x) => x.flagged), [false, false, false]);
  const top = m.notes.filter((n) => n.track === 0);
  assert.deepEqual(top.filter((n) => n.start < 96).map((n) => n.start), [0, 16, 24, 32, 40, 48, 64, 72, 80, 88]);
  assert.deepEqual(top.filter((n) => n.start >= 96 && n.start < 192).map((n) => [n.start - 96, n.dur]),
    [[0, 24], [24, 16], [40, 8], [48, 16], [64, 8], [72, 16], [88, 8]]);
  assert.equal((out.match(/<tuplet type="start"/g) || []).length, 8);
});

test("fixPartTimes gives one part the time signature all the others have", () => {
  const xml = (...times) => `<score-partwise>${times.map((b, i) => `<part id="P${i + 1}"><measure number="1"><attributes><divisions>1</divisions><time><beats>${b}</beats><beat-type>4</beat-type></time></attributes></measure></part>`).join("")}</score-partwise>`;
  const beats = (x) => [...x.matchAll(/<beats>(\d)/g)].map((m) => m[1]).join("");
  assert.equal(beats(SM.fixPartTimes(xml(4, 4, 6, 4))), "4444");
  for (const same of [xml(4, 4, 4), xml(4, 6), xml(4, 6, 3)]) assert.equal(SM.fixPartTimes(same), same);
});

test("fixPlainTriplets leaves a measure alone when the triplets could be in several places", () => {
  // Nine plain 8ths in 4/4: any beat could be the triplet
  const t = (step) => tupNote(step, "eighth", 4, { tm: true });
  const xml = tupScore(tupNote("C", "eighth", 6).repeat(9) + bass, t("C") + t("D") + t("E") + tupNote("F", "quarter", 12) + tupNote("G", "half", 24) + bass);
  assert.equal(SM.fixPlainTriplets(xml), xml);
  // Eleven plain 8ths (a note of twelve triplet 8ths was missed): kept inside the measure
  const eleven = SM.fixPlainTriplets(tupScore(tupNote("C", "eighth", 6).repeat(11) + bass, t("C") + t("D") + t("E") + tupNote("F", "quarter", 12) + tupNote("G", "half", 24) + bass));
  const m = SM.parseScore(eleven);
  assert.equal(m.measures[0].flagged, false);
  assert.deepEqual(m.notes.filter((n) => n.track === 0 && n.start < 96).map((n) => n.start), [0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 84]);
});

test("buildXml writes the 3 of the triplets", () => {
  const t = (step) => tupNote(step, "eighth", 4, { tm: true });
  const xml = tupScore(t("C") + t("D") + t("E") + tupNote("F", "quarter", 12) + tupNote("G", "half", 24) + bass);
  assert.equal((SM.buildXml(SM.parseScore(xml), xml).match(/<tuplet /g) || []).length, 2);
});

test("fixGraceTriplets makes two grace notes read as triplet 8ths grace notes again", () => {
  // Sopranino recorder, m. 6 and 7: a quarter, two grace 16ths, three triplet 8ths, then two quarters or four 8ths
  const t = (step) => tupNote(step, "eighth", 4, { tm: true }), q = (step) => tupNote(step, "quarter", 12);
  const five = t("C") + t("D") + t("C") + t("B") + t("A");
  const xml = tupScore(q("D") + five + q("G") + q("D") + bass, q("C") + five + tupNote("G", "eighth", 6).repeat(4) + bass);
  const out = SM.addTupletBrackets(SM.fixPlainTriplets(SM.fixGraceTriplets(xml))), m = SM.parseScore(out);
  assert.deepEqual(m.measures.map((x) => x.flagged), [false, false]);
  assert.deepEqual(m.notes.filter((n) => n.track === 0).map((n) => [n.start, n.dur]),
    [[0, 24], [24, 8], [32, 8], [40, 8], [48, 24], [72, 24], [96, 24], [120, 8], [128, 8], [136, 8], [144, 12], [156, 12], [168, 12], [180, 12]]);
  assert.equal((out.match(/<grace\/>/g) || []).length, 4);
  assert.equal((out.match(/<tuplet type="start"/g) || []).length, 2);
  assert.equal(SM.fixGraceTriplets(out), out);
  // Five triplet 8ths in a measure that is not two of them too long
  const other = tupScore(five + t("G") + q("D") + q("E") + bass, q("D") + five + q("G") + bass);
  assert.equal(SM.fixGraceTriplets(other), other);
});

test("addTupletBrackets puts back the 3 of triplets written without it", () => {
  const t = (step, type, dur) => tupNote(step, type, dur, { tm: true });
  const xml = tupScore(
    // quarter-8th, three 8ths, an 8th group already bracketed, then a plain quarter
    t("C", "quarter", 8) + t("D", "eighth", 4) + t("E", "eighth", 4) + t("F", "eighth", 4) + t("G", "eighth", 4) +
    tupNote("A", "eighth", 4, { tm: true, bracket: "start" }) + t("B", "eighth", 4) + tupNote("C", "eighth", 4, { tm: true, bracket: "stop" }) +
    tupNote("D", "quarter", 12) + bass,
    // three triplet quarters, then a lone triplet 8th with a plain dotted quarter (no full group: no bracket)
    t("C", "quarter", 8) + t("D", "quarter", 8) + t("E", "quarter", 8) + t("F", "eighth", 4) + tupNote("G", "quarter", 20) + bass,
  );
  const out = SM.addTupletBrackets(xml);
  const marks = (i) => [...new DOMParser().parseFromString(out, "application/xml").querySelectorAll("measure")][i]
    .querySelectorAll("note");
  const kinds = (i) => [...marks(i)].filter((n) => n.querySelector("staff").textContent === "1")
    .map((n) => [...n.querySelectorAll("tuplet")].map((x) => x.getAttribute("type")).join("") || "-");
  assert.deepEqual(kinds(0), ["start", "stop", "start", "-", "stop", "start", "-", "stop", "-"]);
  assert.deepEqual(kinds(1), ["start", "-", "stop", "-", "-"]);
  assert.equal(SM.addTupletBrackets(out), out);
  // Timing is not changed
  assert.equal(key(SM.parseScore(out)), key(SM.parseScore(xml)));
});

test("fixPlainTriplets makes an 8th read as plain in a run of triplet 8ths a triplet 8th", () => {
  // Tenor recorder, measure 6 of a "Totoro" medley: twelve triplet 8ths, the first read as a plain one (50 of 48)
  const t = (step) => tupNote(step, "eighth", 4, { tm: true });
  const xml = tupScore(tupNote("B", "eighth", 6) + t("C").repeat(11) + bass);
  const out = SM.addTupletBrackets(SM.fixPlainTriplets(xml));
  const m = SM.parseScore(out);
  assert.equal(m.measures[0].flagged, false);
  assert.deepEqual(m.notes.filter((n) => n.track === 0).map((n) => [n.start, n.dur]), Array.from({ length: 12 }, (_, i) => [i * 8, 8]));
  assert.equal((out.match(/<tuplet type="start"/g) || []).length, 4);
  // Real plain 8ths next to triplets, in a measure that fits
  const ok = tupScore(tupNote("B", "eighth", 6).repeat(2) + t("C").repeat(9) + bass);
  assert.equal(SM.fixPlainTriplets(ok), ok);
});

test("addTupletBrackets redraws brackets that do not hold a whole triplet", () => {
  // Measure 4 of the same score: a quarter, then quarter-8th three times, bracketed by homr three notes at a time
  const q = (step, bracket) => tupNote(step, "quarter", 8, { tm: true, bracket });
  const e = (step, bracket) => tupNote(step, "eighth", 4, { tm: true, bracket });
  const kinds = (xml) => [...new DOMParser().parseFromString(xml, "application/xml").querySelectorAll("note")]
    .filter((n) => n.querySelector("staff").textContent === "1")
    .map((n) => [...n.querySelectorAll("tuplet")].map((x) => x.getAttribute("type")).join("") || "-");
  const xml = tupScore(tupNote("B", "quarter", 12) + q("D", "start") + e("C") + q("B", "stop") + e("A", "start") + q("G") + e("B", "stop") + bass);
  const out = SM.addTupletBrackets(xml);
  assert.deepEqual(kinds(out), ["-", "start", "stop", "start", "stop", "start", "stop"]);
  assert.equal(key(SM.parseScore(out)), key(SM.parseScore(xml)));
  assert.equal(SM.addTupletBrackets(out), out);
  // A dotted 8th, 16th and 8th under one 3 are a whole triplet
  const dotted = tupScore(tupNote("C", "eighth", 6, { tm: true, bracket: "start" }) + tupNote("D", "16th", 2, { tm: true }) +
    e("E", "stop") + tupNote("F", "half", 24) + tupNote("G", "quarter", 12) + bass);
  assert.equal(SM.addTupletBrackets(dotted), dotted);
});

test("fixVoiceOverflow leaves measures it cannot fix", () => {
  // Fits the measure
  const full = tupScore(tupNote("C", "half", 24) + tupNote("D", "half", 24) + bass);
  assert.equal(SM.fixVoiceOverflow(full), full);
  // Too long with no gap in the voice
  const long = tupScore(tupNote("C", "half", 24) + tupNote("D", "half", 24) + tupNote("E", "quarter", 12));
  assert.equal(SM.fixVoiceOverflow(long), long);
  // The gap is not as long as the overrun
  const odd = tupScore(tupNote("C", "half", 24) + `<forward><duration>6</duration></forward>` + tupNote("D", "half", 24) + tupNote("E", "eighth", 6));
  assert.equal(SM.fixVoiceOverflow(odd), odd);
});

// ---------- Repeat signs and endings ----------
// Measures as homr 0.7.0 writes them (from its music_xml_generator): |: in the right bar line, and
// the end of the 1st ending in a measure of its own after :|
const repNote = (step) => `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice><type>whole</type><staff>1</staff></note>`;
const repPart = (id, measures) => `<part id="${id}">${measures.map((m, i) => `<measure number="${i + 1}">${i === 0 ? "<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>" : ""}${m}</measure>`).join("")}</part>`;
const repScore = (...parts) => `<?xml version="1.0"?><score-partwise version="4.0"><part-list>${parts.map((_, i) => `<score-part id="P${i + 1}"><part-name>V</part-name></score-part>`).join("")}</part-list>${parts.map((p, i) => repPart(`P${i + 1}`, p)).join("")}</score-partwise>`;
const HOMR_REPEAT = [
  repNote("C"), repNote("D"),
  `<barline location="right"><repeat direction="forward"/></barline>` + repNote("E"),
  repNote("F"),
  `<barline location="left"><ending type="start" number="1"/></barline>` + repNote("G") + `<barline location="right"><repeat direction="backward"/></barline>`,
  `<barline location="right"><ending type="stop" number="1"/></barline>`,
  `<barline location="left"><ending type="start" number="2"/></barline>` + repNote("A"),
  repNote("B"),
];
// [measure number, its notes, its repeat signs and endings]
const repMarks = (xml, part = 0) => {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  return Array.from(doc.querySelectorAll("part")[part].querySelectorAll(":scope > measure")).map((m) => [
    m.getAttribute("number"),
    Array.from(m.querySelectorAll("step")).map((s) => s.textContent).join(""),
    Array.from(m.querySelectorAll("barline")).flatMap((b) => Array.from(b.children).map((c) =>
      `${b.getAttribute("location")}:${c.localName}:${c.getAttribute("direction") || c.getAttribute("type") || c.textContent || ""}${c.getAttribute("number") || ""}`)).join(" "),
  ]);
};

test("fixRepeats puts homr's start repeat on the left and drops the measure it adds after :|", () => {
  const out = SM.fixRepeats(repScore(HOMR_REPEAT));
  assert.deepEqual(repMarks(out), [
    ["1", "C", ""],
    ["2", "D", ""],
    ["3", "E", "left:repeat:forward"],
    ["4", "F", ""],
    ["5", "G", "left:ending:start1 right:ending:stop1 right:repeat:backward"],
    ["6", "A", "left:ending:start2 right:ending:discontinue2"],
    ["7", "B", ""],
  ]);
  assert.equal(SM.fixRepeats(out), out, "running it again changes nothing");
  assert.equal(SM.parseScore(out).measures.length, 7);
});

test("fixRepeats numbers a 2nd ending after a 1st one whose end was missed", () => {
  const m = HOMR_REPEAT.slice();
  m[5] = repNote("A").replace("<note>", `<barline location="left"><ending type="start" number="1"/></barline><note>`);
  m.splice(6, 1);
  const out = SM.fixRepeats(repScore(m));
  assert.deepEqual(repMarks(out).map((x) => x[2]), [
    "", "", "left:repeat:forward", "",
    "left:ending:start1 right:ending:stop1 right:repeat:backward",
    "left:ending:start2 right:ending:discontinue2",
    "",
  ]);
});

test("fixRepeats keeps the staves of a grand staff in step", () => {
  // homr writes each staff as a part; only the upper one got the endings
  const lower = HOMR_REPEAT.filter((_, i) => i !== 5).map((x) => x.replace(/<barline location="\w+"><ending[^>]*\/><\/barline>/g, ""));
  const out = SM.fixRepeats(repScore(HOMR_REPEAT, lower));
  assert.equal(repMarks(out, 0).length, 7);
  assert.equal(repMarks(out, 1).length, 7);
  assert.deepEqual(repMarks(out, 1)[2], ["3", "E", "left:repeat:forward"]);
});

test("fixRepeats keeps a start repeat at the start of a line, and a part's empty pickup", () => {
  // |: after the clef: homr leaves the clef (and the line break) in a measure with no notes
  const out = SM.fixRepeats(repScore([`<print new-system="yes"/>`, `<barline location="right"><repeat direction="forward"/></barline>` + repNote("C"), repNote("D") + `<barline location="right"><repeat direction="backward"/></barline>`]));
  assert.deepEqual(repMarks(out), [["1", "C", "left:repeat:forward"], ["2", "D", "right:repeat:backward"]]);
  assert.match(out, /<measure number="1"><attributes>.*<\/attributes><print new-system="yes"\/><barline location="left"><repeat direction="forward"\/><\/barline><note>/);
  // Another part has notes in the first measure: this part's empty one is a pickup and stays
  const two = SM.fixRepeats(repScore(["", repNote("C") + `<barline location="right"><repeat direction="backward"/></barline>`], [repNote("E"), repNote("F")]));
  assert.equal(repMarks(two, 0).length, 2);
});

test("fixRepeats leaves scores without repeats as they are", () => {
  const xml = fixture("piano.musicxml");
  assert.equal(SM.fixRepeats(xml), xml);
});

test("parseScore / buildXml keep the repeat signs and endings, and the editor can set them", () => {
  const xml = SM.fixRepeats(repScore(HOMR_REPEAT));
  const m = SM.parseScore(xml);
  assert.deepEqual(m.measures.map((x) => [x.fwd, x.back, x.ending]), [
    [false, false, ""], [false, false, ""], [true, false, ""], [false, false, ""],
    [false, true, "1"], [false, false, "2"], [false, false, ""],
  ]);
  const out = SM.buildXml(m, xml);
  assert.deepEqual(repMarks(out), repMarks(xml).map((r) => [r[0], r[1], r[2].replace(/left:repeat/, "left:bar-style:heavy-light left:repeat").replace(/right:ending:stop1 right:repeat/, "right:bar-style:light-heavy right:ending:stop1 right:repeat")]));
  // The reader missed the endings: mark them as the user would in the editor
  const plain = SM.parseScore(SM.fixRepeats(repScore(HOMR_REPEAT.map((x) => x.replace(/<barline location="\w+"><ending[^>]*\/><\/barline>/g, "")))));
  assert.deepEqual(plain.measures.map((x) => x.ending), ["", "", "", "", "", "", ""]);
  plain.measures[4].ending = "1"; plain.measures[5].ending = "2";
  const fixed = SM.buildXml(plain, xml);
  assert.deepEqual(repMarks(fixed).map((r) => r[2]), [
    "", "", "left:bar-style:heavy-light left:repeat:forward", "",
    "left:ending:start1 right:bar-style:light-heavy right:ending:stop1 right:repeat:backward",
    "left:ending:start2 right:ending:discontinue2", "",
  ]);
  // Removing a repeat sign also removes its thick bar line
  plain.measures[2].fwd = false;
  assert.equal(repMarks(SM.buildXml(plain, xml))[2][2], "");
  // An ending of two measures is one bracket
  plain.measures[3].ending = "1"; plain.measures[3].fwd = false;
  const two = repMarks(SM.buildXml(plain, xml)).map((r) => r[2]);
  assert.equal(two[3], "left:ending:start1");
  assert.equal(two[4], "right:bar-style:light-heavy right:ending:stop1 right:repeat:backward");
});

test("insertMeasure adds a measure without repeat signs", () => {
  const m = SM.parseScore(SM.fixRepeats(repScore(HOMR_REPEAT)));
  SM.insertMeasure(m, 4);
  assert.deepEqual([m.measures[5].fwd, m.measures[5].back, m.measures[5].ending], [false, false, ""]);
});

// ---------- Pickup measure and short voices ----------
const pickupScore = (first) => `<?xml version="1.0"?><score-partwise><part-list><score-part id="P1"><part-name>S</part-name></score-part></part-list>
<part id="P1"><measure number="1"><attributes><divisions>4</divisions><key><fifths>-2</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>${first}</measure>
<measure number="2"><note><pitch><step>F</step><octave>4</octave></pitch><duration>16</duration><voice>1</voice><type>whole</type></note></measure></part></score-partwise>`;

test("a first measure shorter than its time signature is a pickup: it keeps its length and is written as measure 0", () => {
  const xml = pickupScore('<note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice><type>16th</type></note><note><pitch><step>E</step><alter>-1</alter><octave>4</octave></pitch><duration>1</duration><voice>1</voice><type>16th</type></note>');
  const m = SM.parseScore(xml);
  assert.equal(m.measures[0].len, SM.PPQ / 2);
  assert.equal(m.measures[0].pickup, true);
  assert.equal(m.measures[0].flagged, false);
  assert.equal(m.measures[1].start, SM.PPQ / 2);
  const out = SM.buildXml(m, xml, null);
  assert.match(out, /<measure number="0" implicit="yes">/);
  assert.match(out, /<measure number="1">/);
  assert.equal(key(SM.parseScore(out)), key(m));
  // An eighth rest only (the voices of a choral score in the pickup): still a pickup
  assert.equal(SM.parseScore(pickupScore('<note><rest/><duration>2</duration><voice>1</voice><type>eighth</type></note>')).measures[0].len, SM.PPQ / 2);
  // A whole-measure rest is not a pickup
  assert.equal(SM.parseScore(pickupScore('<note><rest measure="yes"/><duration>16</duration><voice>1</voice></note>')).measures[0].pickup, undefined);
});

test("fixShortRests: a voice that ends half a beat early gives the missing time to its last rest", () => {
  const n = (step, d, type) => `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>${d}</duration><voice>1</voice><type>${type}</type></note>`;
  const body = n("E", 2, "eighth") + n("B", 2, "eighth") + n("A", 2, "eighth") + n("E", 2, "eighth") + n("F", 2, "eighth")
    + '<note><rest/><duration>2</duration><voice>1</voice><type>eighth</type></note>' + n("E", 1, "16th") + n("F", 1, "16th");
  const xml = pickupScore(n("D", 2, "eighth")).replace('<measure number="2">', `<measure number="2">${body}</measure><measure number="3">`);
  const out = SM.fixShortRests(xml);
  const m = SM.parseScore(out);
  const bar = m.measures[1];
  const ns = m.notes.filter((x) => x.start >= bar.start && x.start < bar.start + bar.len).map((x) => (x.start - bar.start) / SM.PPQ);
  assert.deepEqual(ns, [0, 0.5, 1, 1.5, 2, 3.5, 3.75]);
  assert.match(out, /<rest\/><duration>4<\/duration><voice>1<\/voice><type>quarter<\/type>/);
  assert.equal(SM.fixShortRests(pickupScore(n("D", 2, "eighth"))), pickupScore(n("D", 2, "eighth")), "a pickup is left alone");
});

test("fixSameLengthTimes drops a time signature that keeps the measure length (4/4 -> 16/16), and keeps real changes", () => {
  const time = (b, t) => `<attributes><time><beats>${b}</beats><beat-type>${t}</beat-type></time></attributes>`;
  const whole = '<note><pitch><step>C</step><octave>4</octave></pitch><duration>16</duration><voice>1</voice><type>whole</type></note>';
  const xml = (second) => `<?xml version="1.0"?><score-partwise><part-list><score-part id="P1"/></part-list><part id="P1">`
    + `<measure number="1"><attributes><divisions>4</divisions>${time(4, 4).slice(12, -13)}</attributes>${whole}</measure>`
    + `<measure number="2">${second}${whole}</measure></part></score-partwise>`;
  const out = SM.fixSameLengthTimes(xml(time(16, 16)));
  assert.doesNotMatch(out, /<beats>16<\/beats>/);
  assert.doesNotMatch(out, /<measure number="2"><attributes\/>/, "an emptied <attributes> is removed");
  assert.equal(SM.fixSameLengthTimes(xml(time(3, 4))), xml(time(3, 4)), "a real change stays");
});

test("fixSameLengthTimes turns a 16/16 at the head of a line before a :| into |:", () => {
  // "Angels We Have Heard on High", m. 9: homr read the |: after the clef and key as a time signature 16/16
  const whole = '<note><pitch><step>C</step><octave>4</octave></pitch><duration>16</duration><voice>1</voice><type>whole</type></note>';
  const back = '<barline location="right"><bar-style>light-heavy</bar-style><repeat direction="backward"/></barline>';
  const xml = (sys, end) => `<?xml version="1.0"?><score-partwise><part-list><score-part id="P1"/></part-list><part id="P1">`
    + `<measure number="1"><attributes><divisions>4</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>${whole}</measure>`
    + `<measure number="2">${sys ? '<print new-system="yes"/>' : ""}<attributes><time><beats>16</beats><beat-type>16</beat-type></time></attributes>${whole}</measure>`
    + `<measure number="3">${whole}${end}</measure></part></score-partwise>`;
  const out = SM.fixSameLengthTimes(xml(true, back));
  assert.match(out, /<measure number="2"><print new-system="yes"\/><barline location="left"><repeat direction="forward"\/><\/barline><note>/);
  const m = SM.parseScore(SM.fixRepeats(out));
  assert.deepEqual(m.measures.map((x) => [x.fwd, x.back]), [[false, false], [true, false], [false, true]]);
  // Not at the head of a line, or no :| after it: only the time signature is dropped
  assert.doesNotMatch(SM.fixSameLengthTimes(xml(false, back)), /forward/);
  assert.doesNotMatch(SM.fixSameLengthTimes(xml(true, "")), /forward/);
});

test("guessEndings: a :| measure followed by one that starts the same gets 1st / 2nd endings; other repeats are left alone", () => {
  const n = (step, d) => `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>${d}</duration><voice>1</voice></note>`;
  const back = '<barline location="right"><bar-style>light-heavy</bar-style><repeat direction="backward"/></barline>';
  const score = (m3) => `<?xml version="1.0"?><score-partwise><part-list><score-part id="P1"/></part-list><part id="P1">`
    + `<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>${n("C", 4)}</measure>`
    + `<measure number="2">${n("A", 2)}${n("G", 2)}${back}</measure><measure number="3">${m3}</measure></part></score-partwise>`;
  const out = SM.guessEndings(score(n("A", 2) + n("G", 2)));
  const m = SM.parseScore(out);
  assert.deepEqual(m.measures.map((x) => x.ending), ["", "1", "2"]);
  assert.equal(m.measures[1].back, true);
  assert.equal(SM.guessEndings(score(n("E", 4))), score(n("E", 4)), "a different measure after :| is a plain repeat");
});

// homr wrote an 8th rest and a note as one chord ("青と夏", measure 18): OSMD fails to draw it on Safari
const rcNote = (inner, dur, type, { chord, voice = 1 } = {}) =>
  `<note>${chord ? "<chord/>" : ""}${inner}<duration>${dur}</duration><voice>${voice}</voice><type>${type}</type><staff>1</staff></note>`;
const P = (step, oct = 5) => `<pitch><step>${step}</step><octave>${oct}</octave></pitch>`;

test("fixRestChords drops a rest from a chord and keeps the timing", () => {
  // 8th rest + F (8th) in one chord, then E for the rest of the measure (divisions 12)
  const xml = tupScore(
    rcNote("<rest/>", 6, "eighth") + rcNote(P("F"), 6, "eighth", { chord: true }) + rcNote(P("E"), 42, "half"),
  );
  const out = SM.fixRestChords(xml);
  assert.doesNotMatch(out, /<rest/);
  assert.doesNotMatch(out, /<chord/);
  const top = SM.parseScore(out).notes.map((n) => [n.start, n.dur]);
  assert.deepEqual(top, [[0, 12], [12, 84]]);
});

test("fixRestChords keeps the rest's length when the note is shorter or longer", () => {
  // Rest 8th (6) with a 16th (3) in the chord: a <forward> of 3 keeps E on beat 1.5
  const shorter = SM.fixRestChords(tupScore(
    rcNote("<rest/>", 6, "eighth") + rcNote(P("F"), 3, "16th", { chord: true }) + rcNote(P("G"), 6, "eighth", { chord: true }) + rcNote(P("E"), 42, "half"),
  ));
  assert.match(shorter, /<forward><duration>3<\/duration><voice>1<\/voice><staff>1<\/staff><\/forward>/);
  assert.deepEqual(SM.parseScore(shorter).notes.map((n) => [n.start, n.midi]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), [[0, 77], [0, 79], [12, 76]]);
  // Rest 16th (3) with an 8th (6): a <backup> of 3
  const longer = SM.fixRestChords(tupScore(
    rcNote("<rest/>", 3, "16th") + rcNote(P("F"), 6, "eighth", { chord: true }) + rcNote(P("E"), 45, "half"),
  ));
  assert.match(longer, /<backup><duration>3<\/duration><\/backup>/);
  assert.deepEqual(SM.parseScore(longer).notes.map((n) => [n.start, n.midi]), [[0, 77], [6, 76]]);
  // A rest after <chord/> in a chord of notes: just removed
  const member = SM.fixRestChords(tupScore(
    rcNote(P("C"), 12, "quarter") + rcNote("<rest/>", 12, "quarter", { chord: true }) + rcNote(P("E"), 36, "half"),
  ));
  assert.doesNotMatch(member, /<rest/);
  // Nothing to fix: the same string back
  for (const name of SCORES) assert.equal(SM.fixRestChords(fixture(name)), fixture(name));
});
