import { readFileSync, writeFileSync } from "node:fs";
// The piano part of satb-piano.musicxml alone, first 2 measures: a piano introduction
const s = readFileSync("satb-piano.musicxml", "utf8");
const head = s.slice(0, s.indexOf("<part-list>"));
const piano = s.slice(s.indexOf('<part id="P5">'), s.indexOf("</score-partwise>"));
const two = piano.replace(/<measure number="[3-9]">[\s\S]*?<\/measure>/g, "");
writeFileSync("intro.musicxml", head.replace("Old Hundredth", "") + '<part-list><score-part id="P5"><part-name>Piano</part-name></score-part></part-list>' + two + "</score-partwise>\n");
