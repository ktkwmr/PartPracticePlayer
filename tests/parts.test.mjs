// Unit tests for public/partpracticeplayer/parts.mjs (splitting a score into practice parts).
// Run: npm install && npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const { window } = new JSDOM("");
globalThis.DOMParser = window.DOMParser;
globalThis.XMLSerializer = window.XMLSerializer;
const P = await import("../public/partpracticeplayer/parts.mjs");
const SM = await import("../public/partpracticeplayer/score-model.mjs");

// ---------- A small MusicXML writer for the test scores ----------
// part: { name, staves (1 or 2), measures: [[note, …], …] }
// note: [midi or null (rest), quarters, { staff, voice, chord }]
const STEPS = [["C", 0], ["C", 1], ["D", 0], ["D", 1], ["E", 0], ["F", 0], ["F", 1], ["G", 0], ["G", 1], ["A", 0], ["A", 1], ["B", 0]];
function noteXml([midi, q, o = {}]) {
  let x = "<note>";
  if (o.chord) x += "<chord/>";
  if (midi == null) x += "<rest/>";
  else { const [st, al] = STEPS[midi % 12]; x += `<pitch><step>${st}</step>${al ? "<alter>1</alter>" : ""}<octave>${Math.floor(midi / 12) - 1}</octave></pitch>`; }
  x += `<duration>${q * 4}</duration><voice>${o.voice || 1}</voice>`;
  if (o.staff) x += `<staff>${o.staff}</staff>`;
  return x + "</note>";
}
function score(parts, beats = 4) {
  let list = "", body = "";
  parts.forEach((p, i) => {
    const id = "P" + (i + 1);
    list += `<score-part id="${id}"><part-name>${p.name || ""}</part-name></score-part>`;
    body += `<part id="${id}">`;
    p.measures.forEach((m, k) => {
      body += `<measure number="${k + 1}">`;
      if (k === 0) {
        body += `<attributes><divisions>4</divisions><key><fifths>0</fifths></key><time><beats>${beats}</beats><beat-type>4</beat-type></time>`;
        if (p.staves === 2) body += "<staves>2</staves><clef number=\"1\"><sign>G</sign><line>2</line></clef><clef number=\"2\"><sign>F</sign><line>4</line></clef>";
        else body += `<clef><sign>${p.clef || "G"}</sign><line>${p.clef === "F" ? 4 : 2}</line></clef>`;
        body += "</attributes>";
      }
      // Each staff / voice is written after a <backup> to the start of the measure
      let pos = 0;
      for (const n of m) {
        if (n[2] && n[2].backup) { body += `<backup><duration>${pos}</duration></backup>`; pos = 0; }
        if (n[2] && n[2].forward) { body += `<forward><duration>${n[2].forward * 4}</duration></forward>`; pos += n[2].forward * 4; }
        body += noteXml(n);
        if (!(n[2] && n[2].chord)) pos += n[1] * 4;
      }
      body += "</measure>";
    });
    body += "</part>";
  });
  return `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><part-list>${list}</part-list>${body}</score-partwise>`;
}
// A melody of quarter notes in a measure
const q4 = (pitches, o) => pitches.map((p) => [p, 1, o]);
// The same, written after a <backup> to the start of the measure (the second staff or voice)
const back = (notes) => notes.map((n, i) => (i === 0 ? [n[0], n[1], { ...(n[2] || {}), backup: true }] : n));
// Notes of a part of the result, as "start:midi"
function notesOfPart(xml, index) {
  const m = SM.parseScore(xml);
  const tracks = m.tracks.map((t, i) => (t.part === index ? i : -1)).filter((i) => i >= 0);
  return m.notes.filter((n) => tracks.includes(n.track)).sort((a, b) => a.start - b.start || b.midi - a.midi).map((n) => `${n.start / SM.PPQ}:${n.midi}`);
}

// ---------- Tests ----------
test("SATB on four staves with a piano: four voices and an accompaniment, named from their ranges", () => {
  const voice = (pitches, clef) => ({ name: "Voice", clef, measures: [q4(pitches), q4(pitches)] });
  const piano = { name: "Piano", staves: 2, measures: [[...q4([72, 74, 76, 77], { staff: 1 }), ...back(q4([48, 50, 52, 53], { staff: 2, voice: 5 }))], q4([72, 72, 72, 72], { staff: 1 })] };
  const xml = score([voice([72, 74, 76, 77]), voice([65, 67, 67, 65]), voice([57, 59, 60, 60], "F"), voice([48, 43, 48, 41], "F"), piano]);
  const r = P.splitParts(xml, { lang: "en", fromOmr: true });
  assert.deepEqual(r.parts.map((p) => p.name), ["Soprano", "Alto", "Tenor", "Bass", "Accompaniment"]);
  assert.deepEqual(r.parts.map((p) => p.role), ["voice", "voice", "voice", "voice", "accompaniment"]);
  assert.equal(P.partList(r.xml).length, 5);
  assert.equal(P.partList(r.xml)[4].staves, 2, "the piano keeps its two staves");
  assert.deepEqual(notesOfPart(r.xml, 0), ["0:72", "1:74", "2:76", "3:77", "4:72", "5:74", "6:76", "7:77"]);
});

test("Japanese names", () => {
  const voice = (pitches, clef) => ({ name: "", clef, measures: [q4(pitches)] });
  const r = P.splitParts(score([voice([72, 74, 76, 77]), voice([65, 67, 67, 65]), voice([57, 59, 60, 60], "F"), voice([48, 43, 48, 41], "F")]), { lang: "ja", fromOmr: true });
  assert.deepEqual(r.parts.map((p) => p.name), ["ソプラノ", "アルト", "テノール", "バス"]);
});

test("hymn style (one grand staff, two notes per staff): four voice parts, top note to the upper voice", () => {
  const m = [
    [72, 1, { staff: 1 }], [65, 1, { staff: 1, chord: true }], [74, 1, { staff: 1 }], [67, 1, { staff: 1, chord: true }],
    [76, 1, { staff: 1 }], [67, 1, { staff: 1, chord: true }], [72, 1, { staff: 1 }], // a single note: both sing it
    [57, 1, { staff: 2, voice: 5, backup: true }], [48, 1, { staff: 2, voice: 5, chord: true }], [59, 1, { staff: 2, voice: 5 }], [43, 1, { staff: 2, voice: 5, chord: true }],
    [60, 1, { staff: 2, voice: 5 }], [48, 1, { staff: 2, voice: 5, chord: true }], [60, 1, { staff: 2, voice: 5 }], [53, 1, { staff: 2, voice: 5, chord: true }],
  ];
  const xml = score([{ name: "Piano", staves: 2, measures: [m, m] }]);
  const r = P.splitParts(xml, { lang: "en", fromOmr: true });
  assert.deepEqual(r.parts.map((p) => p.name), ["Soprano", "Alto", "Tenor", "Bass"]);
  assert.deepEqual(notesOfPart(r.xml, 0).slice(0, 4), ["0:72", "1:74", "2:76", "3:72"]);
  assert.deepEqual(notesOfPart(r.xml, 1).slice(0, 4), ["0:65", "1:67", "2:67", "3:72"], "the single note is the alto's too");
  assert.deepEqual(notesOfPart(r.xml, 3).slice(0, 4), ["0:48", "1:43", "2:48", "3:53"]);
});

test("two written voices on a staff named Women / Men: soprano, alto, tenor, bass", () => {
  // Voice 1 in half notes, voice 2 in quarter notes: different rhythms, so separate voices
  const women = [[76, 2], [74, 2], [67, 1, { voice: 2, backup: true }], [65, 1, { voice: 2 }], [64, 1, { voice: 2 }], [65, 1, { voice: 2 }]];
  const men = [[60, 2], [59, 2], [48, 1, { voice: 2, backup: true }], [50, 1, { voice: 2 }], [52, 1, { voice: 2 }], [53, 1, { voice: 2 }]];
  const xml = score([{ name: "Women", measures: [women, women] }, { name: "Men", clef: "F", measures: [men, men] }]);
  const r = P.splitParts(xml, { lang: "en" });
  assert.deepEqual(r.parts.map((p) => p.name), ["Soprano", "Alto", "Tenor", "Bass"]);
  assert.deepEqual(notesOfPart(r.xml, 0).slice(0, 2), ["0:76", "2:74"]);
  assert.deepEqual(notesOfPart(r.xml, 1).slice(0, 4), ["0:67", "1:65", "2:64", "3:65"]);
});

test("piano music (one grand staff, full chords): right hand and left hand", () => {
  const m = [
    [72, 1, { staff: 1 }], [76, 1, { staff: 1 }], [79, 1, { staff: 1 }], [84, 1, { staff: 1 }],
    [36, 1, { staff: 2, voice: 5, backup: true }], [43, 1, { staff: 2, voice: 5, chord: true }], [48, 1, { staff: 2, voice: 5, chord: true }], [36, 3, { staff: 2, voice: 5 }],
  ];
  const r = P.splitParts(score([{ name: "Piano", staves: 2, measures: [m, m, m] }]), { lang: "ja", fromOmr: true });
  assert.deepEqual(r.parts.map((p) => p.name), ["右手", "左手"]);
  assert.deepEqual(r.parts.map((p) => p.role), ["instrument", "instrument"]);
});

test("a single melody stays one part", () => {
  const r = P.splitParts(score([{ name: "Voice", measures: [q4([60, 62, 64, 65]), q4([67, 67, 67, 67])] }]), { lang: "en", fromOmr: true });
  assert.equal(r.parts.length, 1);
  assert.equal(r.parts[0].name, "Melody");
  assert.equal(notesOfPart(r.xml, 0).length, 8);
});

test("instrument parts of a MusicXML file keep their names and are not split", () => {
  const fl = { name: "Flute", measures: [[[72, 1], [76, 1, { chord: true }], [74, 1], [77, 1, { chord: true }], [76, 2], [79, 2, { chord: true }]]] };
  const cl = { name: "Clarinet in B♭", measures: [q4([60, 62, 64, 65])] };
  const r = P.splitParts(score([fl, cl]), { lang: "en" });
  assert.deepEqual(r.parts.map((p) => p.name), ["Flute", "Clarinet in B♭"]);
  assert.deepEqual(r.parts.map((p) => p.role), ["instrument", "instrument"]);
});

test("named voice parts keep their names; a second Soprano is numbered", () => {
  const r = P.splitParts(score([
    { name: "Soprano", measures: [q4([72, 74, 76, 77])] }, { name: "S.", measures: [q4([69, 71, 72, 74])] },
    { name: "Alto", measures: [q4([65, 67, 67, 65])] },
  ]), { lang: "en" });
  assert.deepEqual(r.parts.map((p) => p.name), ["Soprano 1", "Soprano 2", "Alto"]);
});

test("mergeFragments: a piano-only intro, then the choir joins — parts line up, the choir rests in the intro", () => {
  const piano = (n) => ({ name: "Piano", staves: 2, measures: Array.from({ length: n }, () => [...q4([72, 74, 76, 77], { staff: 1 }), [48, 4, { staff: 2, voice: 5, backup: true }]]) });
  const intro = score([piano(2)]);
  const choir = score([{ name: "Voice", measures: [q4([72, 72, 72, 72]), q4([74, 74, 74, 74])] }, { name: "Voice", clef: "F", measures: [q4([48, 48, 48, 48]), q4([50, 50, 50, 50])] }, piano(2)]);
  const merged = P.mergeFragments([intro, choir]);
  const parts = P.partList(merged);
  assert.equal(parts.length, 3);
  assert.equal(parts[2].staves, 2);
  const m = SM.parseScore(merged);
  assert.equal(m.measures.length, 4);
  assert.equal(m.measures.filter((x) => x.flagged).length, 0, "every measure has the right length");
  assert.deepEqual(notesOfPart(merged, 0), ["8:72", "9:72", "10:72", "11:72", "12:74", "13:74", "14:74", "15:74"]);
  assert.equal(notesOfPart(merged, 2).filter((s) => s.endsWith(":48")).length, 4, "the piano plays in every measure");
  // And it splits as a choir with an accompaniment
  const r = P.splitParts(merged, { lang: "en", fromOmr: true });
  assert.deepEqual(r.parts.map((p) => p.role), ["voice", "voice", "accompaniment"]);
});

test("mergeFragments: two pages with the same parts are joined in order", () => {
  const page = (p) => score([{ name: "Voice", measures: [q4(p)] }, { name: "Voice", clef: "F", measures: [q4(p.map((x) => x - 24))] }]);
  const merged = P.mergeFragments([page([60, 62, 64, 65]), page([67, 69, 71, 72])]);
  assert.deepEqual(notesOfPart(merged, 0), ["0:60", "1:62", "2:64", "3:65", "4:67", "5:69", "6:71", "7:72"]);
  assert.match(merged, /new-system="yes"/);
});

test("splitFragments / renamePart / nameKind", () => {
  assert.deepEqual(P.splitFragments(`<a/>\n${P.FRAGMENT_MARK}\n<b/>`), ["<a/>", "<b/>"]);
  const xml = score([{ name: "Voice", measures: [q4([60, 62, 64, 65])] }]);
  assert.equal(P.partList(P.renamePart(xml, 0, "My part"))[0].name, "My part");
  assert.deepEqual(P.nameKind("Sop."), { single: "S" });
  assert.deepEqual(P.nameKind("ソプラノ・アルト"), { pair: ["S", "A"] });
  assert.deepEqual(P.nameKind("男声"), { pair: ["T", "B"] });
  assert.deepEqual(P.nameKind("Pno."), { piano: true });
  assert.deepEqual(P.nameKind("混声合唱"), { choir: true });
});

test("a score whose parts need no splitting is kept as it is (lyrics stay), with the names set", () => {
  const xml = score([{ name: "", measures: [q4([72, 74, 76, 77])] }, { name: "", clef: "F", measures: [q4([48, 50, 52, 53])] }]).replace("<duration>4</duration>", "<duration>4</duration><lyric><text>la</text></lyric>");
  const r = P.splitParts(xml, { lang: "ja", fromOmr: false });
  assert.equal(r.kept, true);
  assert.match(r.xml, /<lyric><text>la<\/text><\/lyric>/);
  assert.deepEqual(P.partList(r.xml).map((p) => p.name), ["女声", "男声"]);
});

test("a tenor read on a treble clef (its 8 is not read) is played an octave lower, with a treble-8 clef", () => {
  const voice = (pitches, clef) => ({ name: "Voice", clef, measures: [q4(pitches)] });
  // Tenor written on a treble clef as the reader sees it: an octave above the sound
  const r = P.splitParts(score([voice([72, 74, 76, 77]), voice([65, 67, 67, 65]), voice([69, 71, 72, 72]), voice([48, 43, 48, 41], "F")]), { lang: "en", fromOmr: true });
  assert.deepEqual(r.parts.map((p) => p.name), ["Soprano", "Alto", "Tenor", "Bass"]);
  assert.deepEqual(notesOfPart(r.xml, 2), ["0:57", "1:59", "2:60", "3:60"]);
  assert.match(r.xml, /<clef-octave-change>-1<\/clef-octave-change>/);
  // A MusicXML file says what it means: left as it is
  const r2 = P.splitParts(score([voice([72, 74, 76, 77]), voice([65, 67, 67, 65]), voice([69, 71, 72, 72]), voice([48, 43, 48, 41], "F")]), { lang: "en", fromOmr: false });
  assert.deepEqual(notesOfPart(r2.xml, 2), ["0:69", "1:71", "2:72", "3:72"]);
});

test("choir staves read as a two-staff part (S.A. bracketed with T.) above the piano: soprano, alto, tenor, accompaniment", () => {
  // What homr makes of a 混声三部 score: the bracketed S.A. and T. staves as one two-staff "Piano" part
  const sa = [[72, 2], [69, 2], [65, 1, { voice: 2, backup: true }], [65, 1, { voice: 2 }], [64, 1, { voice: 2 }], [65, 1, { voice: 2 }]];
  const choir = [...sa.map((n) => [n[0], n[1], { ...(n[2] || {}), staff: 1 }]), ...back(q4([53, 55, 57, 58], { staff: 2, voice: 5 }))];
  const piano = [[72, 1, { staff: 1 }], [76, 1, { staff: 1, chord: true }], [79, 1, { staff: 1, chord: true }], [74, 1, { staff: 1 }], [77, 1, { staff: 1, chord: true }], [81, 1, { staff: 1, chord: true }],
    [72, 2, { staff: 1 }], [76, 2, { staff: 1, chord: true }], [79, 2, { staff: 1, chord: true }], [29, 4, { staff: 2, voice: 5, backup: true }], [41, 4, { staff: 2, voice: 5, chord: true }]];
  const xml = score([{ name: "Piano", staves: 2, measures: [choir, choir] }, { name: "Piano", staves: 2, measures: [piano, piano] }]);
  const r = P.splitParts(xml, { lang: "ja", fromOmr: true });
  assert.deepEqual(r.parts.map((p) => p.name), ["ソプラノ", "アルト", "テノール", "伴奏"]);
  assert.deepEqual(r.parts.map((p) => p.role), ["voice", "voice", "voice", "accompaniment"]);
  assert.deepEqual(notesOfPart(r.xml, 1).slice(0, 4), ["0:65", "1:65", "2:64", "3:65"]);
  assert.deepEqual(notesOfPart(r.xml, 2).slice(0, 4), ["0:53", "1:55", "2:57", "3:58"]);
});

test("two piano parts (piano four hands) are not taken for choir staves", () => {
  const piano = [[72, 1, { staff: 1 }], [76, 1, { staff: 1, chord: true }], [79, 1, { staff: 1, chord: true }], [74, 3, { staff: 1 }], [77, 3, { staff: 1, chord: true }], [81, 3, { staff: 1, chord: true }],
    [36, 4, { staff: 2, voice: 5, backup: true }], [43, 4, { staff: 2, voice: 5, chord: true }]];
  const r = P.splitParts(score([{ name: "Piano", staves: 2, measures: [piano, piano] }, { name: "Piano", staves: 2, measures: [piano, piano] }]), { lang: "en", fromOmr: true });
  assert.equal(r.parts.length, 2);
  assert.ok(r.parts.every((p) => p.role !== "accompaniment" || r.parts.length === 2));
});

test("SATB on four staves with a divisi in the alto (chords in some measures): the alto stays one part", () => {
  const voice = (name, m, clef) => ({ name, clef, measures: m });
  const div = [[65, 1], [62, 1, { chord: true }], [65, 1], [62, 1, { chord: true }], [64, 1], [60, 1, { chord: true }], [65, 1]];
  const xml = score([voice("Voice", [q4([72, 74, 76, 77]), q4([72, 74, 76, 77])]), voice("Voice", [q4([65, 67, 67, 65]), div]),
    voice("Voice", [q4([69, 71, 72, 72]), q4([69, 71, 72, 72])]), voice("Voice", [q4([50, 50, 50, 50]), q4([50, 50, 50, 50])], "F")]);
  const r = P.splitParts(xml, { lang: "ja", fromOmr: true });
  assert.deepEqual(r.parts.map((p) => p.name), ["ソプラノ", "アルト", "テノール", "バス"]);
  assert.equal(notesOfPart(r.xml, 1).length, 11, "both notes of the divisi stay in the alto");
});

test("two voices on one staff, read with a soprano note in the alto's voice and late: the lines are followed and put back in time", () => {
  // What the reader made of "Angels We Have Heard on High", m. 2 (S: C. Bb A, A: G E F): the soprano's dotted
  // quarter alone in voice 2; the alto's G E, the soprano's Bb (half a beat late) and the A/F chord (late, past
  // the bar line) in voice 1. Then a measure where the last note on one stem is sung by both
  const m1 = [[72, 1.5, { voice: 2 }], [67, 1, { voice: 1, backup: true }], [64, 1, { voice: 1 }], [70, 0.5, { voice: 1 }], [69, 2, { voice: 1 }], [65, 2, { voice: 1, chord: true }]];
  const m2 = [[69, 1.5, { voice: 2 }], [65, 1, { voice: 1, backup: true }], [64, 1, { voice: 1 }], [67, 0.5, { voice: 1 }], [65, 2, { voice: 1 }]];
  const r = P.splitParts(score([{ name: "S A", measures: [m1, m2] }, { name: "T B", clef: "F", measures: [q4([60, 60, 60, 60]), q4([60, 60, 60, 60])] }]), { lang: "en" });
  assert.deepEqual(r.parts.map((p) => p.name).slice(0, 2), ["Soprano", "Alto"]);
  assert.deepEqual(notesOfPart(r.xml, 0), ["0:72", "1.5:70", "2:69", "4:69", "5.5:67", "6:65"]);
  assert.deepEqual(notesOfPart(r.xml, 1), ["0:67", "1:64", "2:65", "4:65", "5:64", "6:65"]);
});

test("a note held over the barline fills the start of the next measure (no gap to close)", () => {
  // "Angels We Have Heard on High", m. 9–11 (T: A half, D half tied over, C half tied over, Bb): the reader writes each
  // tied half note as a whole note on beat 3. Closing the "gap" at the start of m. 10 moved the C to beat 1, under the D
  const m1 = [[57, 2, { voice: 1 }], [62, 4, { voice: 1 }], [53, 2, { voice: 2, backup: true }], [50, 1, { voice: 2 }], [53, 1, { voice: 2 }]];
  const m2 = [[55, 2, { voice: 2 }], [48, 1, { voice: 2 }], [52, 1, { voice: 2 }], [60, 4, { voice: 1, backup: true, forward: 2 }]];
  const m3 = [[53, 2, { voice: 2 }], [46, 1, { voice: 2 }], [50, 1, { voice: 2 }], [58, 2, { voice: 1, backup: true, forward: 2 }]];
  const r = P.splitParts(score([{ name: "Men", clef: "F", measures: [m1, m2, m3] }]), { lang: "en", fromOmr: true });
  assert.deepEqual(r.parts.map((p) => p.name), ["Tenor", "Bass"]);
  assert.deepEqual(notesOfPart(r.xml, 0), ["0:57", "2:62", "6:60", "10:58"]);
  assert.deepEqual(notesOfPart(r.xml, 1), ["0:53", "2:50", "3:53", "4:55", "6:48", "7:52", "8:53", "10:46", "11:50"]);
});

test("fixOctaveSlips: a note read an octave off is put back; real leaps are kept", () => {
  const line = (pitches) => pitches.map((midi, i) => ({ start: i * 24, dur: 24, midi }));
  const midis = (r) => (r ? r.map((n) => n.midi) : null);
  // "Angels We Have Heard on High", m. 8–9: soprano F4 | C6 (for C5) D5 C5; alto F4 | F5 (for F4) A4 G4
  assert.deepEqual(midis(P.fixOctaveSlips(line([65, 84, 74, 72]))), [65, 72, 74, 72]);
  assert.deepEqual(midis(P.fixOctaveSlips(line([65, 77, 69, 67]))), [65, 65, 69, 67]);
  // An octave leap there and back, a leap of a sixth, and a leap that stays far either way are kept
  assert.equal(P.fixOctaveSlips(line([60, 72, 60])), null);
  assert.equal(P.fixOctaveSlips(line([60, 69, 67, 65])), null);
  assert.equal(P.fixOctaveSlips(line([48, 72, 79])), null);
  // Chords (divisi) are left alone
  assert.equal(P.fixOctaveSlips([{ start: 0, dur: 24, midi: 65 }, { start: 24, dur: 24, midi: 84 }, { start: 24, dur: 24, midi: 77 }, { start: 48, dur: 24, midi: 74 }]), null);
});
