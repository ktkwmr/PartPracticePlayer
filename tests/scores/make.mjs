// Test scores: "Old Hundredth" (Genevan Psalter, 1551, public domain), a simple four-part setting
// SATB on four staves + piano (grand staff), and hymn style (SA / TB on a grand staff)
import { writeFileSync } from "node:fs";
const STEPS = [["C",0],["C",1],["D",0],["E",-1],["E",0],["F",0],["F",1],["G",0],["G",1],["A",0],["B",-1],["B",0]];
const TYPE = { 1: "quarter", 2: "half", 3: "half", 4: "whole" };
// [midi, quarters] per voice; G major, 4/4. Phrase: G G F# E D G A B / B B B A G C B A
const S = [[67,2],[67,1],[66,1],[64,1],[62,1],[67,1],[69,1],[71,2],[71,2],  [71,1],[71,1],[71,1],[69,1],[67,1],[72,1],[71,1],[69,1],[67,4]];
const A = [[62,2],[62,1],[62,1],[60,1],[59,1],[62,1],[62,1],[62,2],[62,2],  [62,1],[64,1],[62,1],[62,1],[59,1],[64,1],[62,1],[60,1],[59,4]];
const T = [[59,2],[59,1],[57,1],[55,1],[55,1],[59,1],[57,1],[55,2],[55,2],  [55,1],[55,1],[55,1],[54,1],[55,1],[55,1],[55,1],[54,1],[55,4]];
const B = [[43,2],[43,1],[50,1],[48,1],[55,1],[52,1],[50,1],[43,2],[43,2],  [43,1],[52,1],[55,1],[50,1],[52,1],[48,1],[50,1],[50,1],[43,4]];
const pitch = (m) => { const [st, al] = STEPS[m % 12]; return `<pitch><step>${st}</step>${al ? `<alter>${al}</alter>` : ""}<octave>${Math.floor(m / 12) - 1}</octave></pitch>`; };
const note = (m, q, { voice = 1, staff = 0, chord = false, stem = null } = {}) =>
  `<note>${chord ? "<chord/>" : ""}${pitch(m)}<duration>${q * 4}</duration><voice>${voice}</voice><type>${TYPE[q]}</type>${q === 3 ? "<dot/>" : ""}${stem ? `<stem>${stem}</stem>` : ""}${staff ? `<staff>${staff}</staff>` : ""}</note>`;
// Split a voice into measures of 4 quarters
const measures = (v) => { const out = [[]]; let pos = 0; for (const [m, q] of v) { if (pos === 4) { out.push([]); pos = 0; } out[out.length - 1].push([m, q]); pos += q; } return out; };
const attrs = (clefs, staves = 1, tempo = true) => `<attributes><divisions>4</divisions><key><fifths>1</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time>${staves > 1 ? `<staves>${staves}</staves>` : ""}${clefs}</attributes>`;
const G = (n = 0) => `<clef${n ? ` number="${n}"` : ""}><sign>G</sign><line>2</line></clef>`;
const F = (n = 0) => `<clef${n ? ` number="${n}"` : ""}><sign>F</sign><line>4</line></clef>`;
const T8 = `<clef><sign>G</sign><line>2</line><clef-octave-change>-1</clef-octave-change></clef>`;
const head = (parts) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0"><work><work-title>Old Hundredth</work-title></work><part-list>${parts.map((p, i) => `<score-part id="P${i + 1}"><part-name>${p}</part-name></score-part>`).join("")}</part-list>`;
const tempo = `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>96</per-minute></metronome></direction-type><sound tempo="96"/></direction>`;

// 1) SATB on four staves + piano (piano doubles: RH = S+A, LH = T+B)
function satbPiano(names) {
  const vs = [S, A, T, B], clefs = [G(), G(), T8, F()];
  let xml = head([...names, "Piano"]);
  vs.forEach((v, i) => {
    xml += `<part id="P${i + 1}">`;
    measures(v).forEach((m, k) => { xml += `<measure number="${k + 1}">${k === 0 ? attrs(clefs[i]) + (i === 0 ? tempo : "") : ""}${m.map(([p, q]) => note(p, q)).join("")}</measure>`; });
    xml += "</part>";
  });
  xml += `<part id="P5">`;
  const ms = [S, A, T, B].map(measures);
  ms[0].forEach((_, k) => {
    xml += `<measure number="${k + 1}">${k === 0 ? attrs(G(1) + F(2), 2) : ""}`;
    xml += ms[0][k].map(([p, q], j) => note(p, q, { staff: 1 }) + note(ms[1][k][j][0], q, { staff: 1, chord: true })).join("");
    xml += `<backup><duration>16</duration></backup>`;
    xml += ms[2][k].map(([p, q], j) => note(p, q, { staff: 2, voice: 5 }) + note(ms[3][k][j][0], q, { staff: 2, voice: 5, chord: true })).join("");
    xml += "</measure>";
  });
  return xml + "</part></score-partwise>\n";
}
// 2) Hymn style: one part, two staves, SA (stems up / down) and TB, as separate voices
function hymn() {
  let xml = head(["Choir"]) + `<part id="P1">`;
  const ms = [S, A, T, B].map(measures);
  ms[0].forEach((_, k) => {
    xml += `<measure number="${k + 1}">${k === 0 ? attrs(G(1) + F(2), 2) + tempo : ""}`;
    xml += ms[0][k].map(([p, q]) => note(p, q, { staff: 1, voice: 1, stem: "up" })).join("");
    xml += `<backup><duration>16</duration></backup>` + ms[1][k].map(([p, q]) => note(p, q, { staff: 1, voice: 2, stem: "down" })).join("");
    xml += `<backup><duration>16</duration></backup>` + ms[2][k].map(([p, q]) => note(p, q, { staff: 2, voice: 5, stem: "up" })).join("");
    xml += `<backup><duration>16</duration></backup>` + ms[3][k].map(([p, q]) => note(p, q, { staff: 2, voice: 6, stem: "down" })).join("");
    xml += "</measure>";
  });
  return xml + "</part></score-partwise>\n";
}
writeFileSync("satb-piano.musicxml", satbPiano(["Soprano", "Alto", "Tenor", "Bass"]));
writeFileSync("satb-piano-unnamed.musicxml", satbPiano(["", "", "", ""]));
writeFileSync("hymn.musicxml", hymn());
console.log("ok");
