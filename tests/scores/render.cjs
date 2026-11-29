const { chromium } = require("playwright");
const fs = require("fs");
(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1240, height: 1754 }, deviceScaleFactor: 1 });
  await page.goto("http://127.0.0.1:8787/partpracticeplayer/vendor/opensheetmusicdisplay.min.js");
  await page.setContent('<html><body style="margin:0;background:#fff"><div id="s" style="width:1240px;padding:40px 30px;box-sizing:border-box"></div></body></html>');
  await page.addScriptTag({ url: "http://127.0.0.1:8787/partpracticeplayer/vendor/opensheetmusicdisplay.min.js" });
  for (const name of process.argv.slice(2)) {
    const xml = fs.readFileSync("scores/" + name + ".musicxml", "utf8");
    await page.evaluate(async (xml) => {
      const el = document.getElementById("s"); el.innerHTML = "";
      const o = new opensheetmusicdisplay.OpenSheetMusicDisplay(el, { backend: "svg", drawTitle: true, drawPartNames: true, autoResize: false });
      await o.load(xml); o.zoom = 1.0; o.render();
    }, xml);
    await page.locator("#s").screenshot({ path: "scores/" + name + ".png" });
    console.log("wrote", name + ".png");
  }
  await b.close();
})();
