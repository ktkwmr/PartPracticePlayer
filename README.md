# Part Practice Player（パート練習プレイヤー）

Choir part practice from a photo of the score. Take a picture of a choral score (or open a PDF or MusicXML file), choose your part, and hear it louder than the others — or on its own, or everything but yours. The notes are read with optical music recognition ([homr](https://github.com/liebharc/homr)) **inside your browser**, split into parts (two voices sharing a staff become two parts; a piano accompaniment stays one part), and played with a cursor on the score.

合唱の楽譜を撮るだけで、自分のパートの音取り音源に。楽譜の写真（PDF・MusicXML も可）を開いて自分のパートを選ぶと、そのパートを大きく、ほかのパートを小さく鳴らします（自分のみ・自分以外にも切り替え可）。音符の読み取り（光学楽譜認識、[homr](https://github.com/liebharc/homr)）は**ブラウザの中で**行い、パートに分けて（1 段の 2 声部は 2 つのパートに、ピアノ伴奏は 1 つのパートに）、楽譜の上のカーソルとともに再生します。

**▶ https://ktkwmr.com/partpracticeplayer/** (日本語: https://ktkwmr.com/partpracticeplayer/ja/)

Built from [Sheet Music Player](https://github.com/ktkwmr/SheetMusicPlayer) (reading engine, editor, playback) and [Note Namer](https://github.com/ktkwmr/NoteNamer) (note names). The plan is in [`docs/handoff.md`](docs/handoff.md).
Sheet Music Player（読み取り・編集・再生）と Note Namer（音名）をもとに作っています。仕様は [`docs/handoff.md`](docs/handoff.md)。

## Features / 機能

- **Open a score**: take photos of the pages, or choose images (JPEG, PNG, HEIC on iPhone, …), PDFs, or a MusicXML file (.musicxml / .xml / .mxl). Pages are read in order as one score (up to 12 files). The screen stays on while reading
  楽譜を開く：ページを撮る、または画像（JPEG・PNG・iPhone の HEIC など）・PDF・MusicXML を選ぶ。ページは順番に 1 曲として読み取る（12 ファイルまで）。読み取り中は画面を消さない
- **Parts** (`parts.mjs`): one part per staff; a staff shared by two voices (SA / TB, hymn style) is split into an upper and a lower part (by written voice, or the top note of a chord to the upper part); a piano grand staff next to voices becomes “Accompaniment”; piano music becomes right hand / left hand. Names come from the score (Soprano, S., ソプラノ, Women, 男声 …) or are guessed from the number of parts and their range, and can be renamed. A tenor on a treble clef read from a photo is played an octave lower
  パート：段ごとに 1 パート。1 段の 2 声部（SA・TB・讃美歌型）は上下 2 パートに（声部、または和音の上の音を上のパートに）。声のパートと一緒のピアノの大譜表は「伴奏」、ピアノ曲は右手・左手。名前は楽譜から（Soprano・S.・ソプラノ・女声・男声など）、読めなければパートの数と音域から推定し、変更可。写真のト音記号のテノールは 1 オクターブ下で鳴らす
- **Your part**: “Which part do you sing?” after reading; your part is colored on the score. Four mixes: mine louder / mine only / all but mine (minus one) / all; accompaniment on / off; a mixer with volume, sound (piano, organ, flute, soft voice), mute, and solo per part
  自分のパート：読み取り後に「あなたのパートは？」。楽譜の自分のパートに色を付ける。聞こえ方は 自分を強調・自分のみ・自分以外（マイナスワン）・全体、伴奏のあり／なし、パートごとの音量・音色（ピアノ・オルガン・フルート・やわらかい声）・消音・ソロのミキサー
- **Practice**: tempo −5 / +5 or any number (the score's tempo is written above the first measure), loop the measures you tap, note names on your part (fixed / movable Do), metronome, count-in, transpose
  練習：テンポの変更（楽譜のテンポは最初の小節の上に表示）、タップした小節のループ、自分のパートの階名（固定ド・移動ド）、メトロノーム、カウントイン、移調
- **Fix notes**: piano-roll editor for pitch, timing, and length, and “Move selected notes to…” another part
  読み取りを直す：ピアノロールで音の高さ・タイミング・長さを直し、「選んだ音符を移す先…」で別のパートへ移す
- **Save / share**: MP3 of what you hear (your part louder, at your speed — to send to your choir), MIDI (one track per part), MusicXML. The last 10 scores are kept with your part and mix. Installable PWA, works offline after the first visit. English / Japanese
  保存・共有：聞こえているとおりの MP3（合唱団への共有に）、MIDI（パートごと）、MusicXML。最近の 10 曲をパートやミキサーの設定と一緒に保存。ホーム画面に追加でき、2 回目からはオフラインでも動く。英語・日本語

## Requirements / 動作環境

| | |
|---|---|
| Browser | Tested on Chrome and Edge 137 or later on a computer, Safari on iPhone (iOS 27.2), and Chrome on Android. The engine needs **WebAssembly JavaScript Promise Integration (JSPI)**; browsers without it get a message instead of a broken page. Firefox 153+ and Safari 27+ on a Mac also have JSPI but are untested (older phones may lack the memory) |
| Memory | About 2 GB free while reading |
| Time | Roughly 10–60 seconds per page, depending on the device (phone or computer) and the number of staves (measured: 40–70 s per page on a 2-core cloud machine) |
| First visit | Downloads ~127 MB once |

| | |
|---|---|
| ブラウザ | 動作確認は PC の Chrome・Edge 137 以降、iPhone の Safari（iOS 27.2）、Android の Chrome。エンジンが **WebAssembly JavaScript Promise Integration（JSPI）** を使い、JSPI のないブラウザでは案内を表示する。Firefox 153 以降・Mac の Safari 27 以降にも JSPI はあるが未確認（古いスマホはメモリが足りないことがある） |
| メモリ | 読み取り中に約 2GB |
| 時間 | 端末（スマホ・PC）の性能と段の数によって 1 ページ 10〜60 秒ほど（2 コアのクラウド環境で 1 ページ 40〜70 秒を実測） |
| 初回 | 約 127MB を 1 回だけダウンロード |

## How it works / 仕組み

```
file / photo ──► page canvas (PDF.js for PDF) ──► RGBA pixels
                                   │
   tempo: Tesseract.js on the top of page 1 ─┐
                                   ▼          │
   omr-worker.mjs (Web Worker)                │
     Pyodide ─ homr (unchanged) + engine/python/smp_omr.py
        └─ engine/python/onnxruntime/  ← onnxruntime API on top of onnxruntime-web,
                                          called synchronously with JSPI (pyodide.ffi.run_sync)
                                   ▼          ▼
                             MusicXML (+ tempo) ──► OpenSheetMusicDisplay ──► timeline
                                                                   │
                                     Web Audio scheduler ◄─────────┴──► cursor on the staff
```

- homr's segmentation model and encoder are **quantized to int8** (57→14 MB and 52→15 MB). On the six test scores the results were exactly the same as with the original models, and reading was faster. The decoder is already int8 and is split into two files (Cloudflare Workers serves files up to 25 MiB).
- **The engine runs on one thread** (with more, the first model run never finishes when it is called from Python through JSPI; under investigation). One thread works without SharedArrayBuffer, so the site is **not** cross-origin isolated (no COOP / COEP): under COEP the browser would not show the Google AdSense ad frames.
- homr の分割モデルとエンコーダーは **int8 に量子化**（57→14MB、52→15MB）。6 つのテスト楽譜で元のモデルと結果が完全に一致し、速くなった。デコーダーは元から int8 で、Cloudflare Workers の 1 ファイル 25MiB の制限に合わせて 2 つに分割。
- **エンジンは 1 スレッドで動かしている**（複数スレッドにすると、Python から JSPI 経由で呼んだときに最初のモデルの実行が終わらなくなる。調査中）。1 スレッドなら SharedArrayBuffer は要らないので、**cross-origin isolation（COOP / COEP）は使っていない**（COEP があると Google AdSense の広告の枠が表示されない）。

## Privacy / プライバシー

- The photos, images, and PDFs you open are read only in your browser and are never sent to a server. Camera photos are not saved. The app has no accounts. The app screen shows ads from Google AdSense (an anchor ad at the bottom); the guides and other pages do not.
- Up to the last 10 scores (as MusicXML) with their titles, file names, tempo, transposition, and part settings (your part, names, mix), plus the app and its reading engine (for offline use), are saved in your browser's storage. Clear this site's data to remove them.
- The site is hosted on Cloudflare, which keeps standard access logs (IP address, time, requested page or file) for operation and security. Page views are counted with Cloudflare Web Analytics, which uses no cookies.
- Only if you choose “Accept all” in the cookie banner, Google Analytics (through Cloudflare Zaraz, sent from Cloudflare's servers with a shortened IP address) records how the app is used: pages viewed and for how long, buttons tapped, playing time, and the kind, number, and result of the files read, the number of parts, and the kind of part chosen. Titles, file names, and the music itself are never sent. Change your choice from “Cookie settings” at the bottom of the page.

- 開いた写真・画像・PDF はブラウザの中だけで読み取り、サーバーには送りません。カメラで撮った写真も保存しません。アカウント登録はありません。アプリの画面には Google AdSense の広告（画面下のアンカー広告）を表示します（記事などのページには出しません）。
- 最近開いた楽譜（最大 10 曲。MusicXML）・タイトル・ファイル名・テンポ・移調・パートの設定（自分のパート・パート名・ミキサー）と、オフラインで使うためのアプリ本体・読み取りエンジンをブラウザ内に保存します。サイトデータを削除すると消えます。
- サイトは Cloudflare で配信しており、運用・セキュリティのために標準的なアクセスログ（IP アドレス、日時、アクセスしたページやファイル）が記録されます。閲覧数は Cookie を使わない Cloudflare Web Analytics で集計しています。
- Cookie のバナーで「すべて同意」を選んだ場合に限り、Google アナリティクス（Cloudflare Zaraz 経由。Cloudflare のサーバーから IP アドレスの末尾を削って送信）でアプリの使われ方（見たページと時間、押したボタン、再生した時間、読み取ったファイルの種類・数・結果、パートの数、選んだパートの種類）を記録します。楽譜のタイトル・ファイル名・内容は送りません。選択はページ下の「Cookie の設定」から変えられます。

The same notice is shown in the app under ⚙ → **Privacy**. The full privacy policy is at `/partpracticeplayer/privacy/` (Japanese: `/partpracticeplayer/ja/privacy/`), and the operator information is at `/partpracticeplayer/about/`.
アプリ内の ⚙ → **プライバシー** でも同じ内容を表示しています。プライバシーポリシーは `/partpracticeplayer/ja/privacy/`、運営者情報は `/partpracticeplayer/ja/about/` にあります。

## Project structure / 構成

```
public/
  _headers                      # security headers (CSP, Permissions-Policy)
  404.html                      # page for unknown URLs under /partpracticeplayer/ (status 404)
  partpracticeplayer/
    index.html                  # the app (HTML / CSS / JS, English and Japanese text)
    omr-worker.mjs              # Web Worker: downloads and caches the engine, runs homr in Pyodide
    score-model.mjs             # MusicXML <-> editable notes (ticks, measures, staves), and back to MusicXML
    parts.mjs                   # practice parts: joins pages / groups of systems, splits voices, names the parts
    note-names.mjs              # note names (Do Re Mi …) on your part (from Note Namer)
    editor.mjs                  # the piano-roll editor (canvas)
    engine/v4/                  # the reading engine, built by scripts/build-engine.py (do not edit)
      pyodide/ ort/ models/ tesseract/ homr.zip manifest.json
    vendor/                     # OpenSheetMusicDisplay and PDF.js (copied by scripts/build-engine.py)
    ja/index.html               # Japanese page, generated from index.html (do not edit)
    guide/ learn-your-part/ faq/  # guide articles, generated from scripts/pages/ (do not edit)
    about/ privacy/ ja/<slug>/  # info pages, generated from scripts/pages/ (do not edit)
    sitemap.xml                 # generated by scripts/build-pages.mjs (do not edit)
    sw.js                       # Service Worker (network first; engine files cache first)
    manifest.json  icons/  og-image.png
    THIRD_PARTY_LICENSES.md     # third-party notices (shown in About), written by scripts/build-engine.py
engine/python/                  # the browser glue for homr (packed into engine/<version>/homr.zip)
  smp_omr.py                    #   entry point: pixels → MusicXML (one per group of systems with the same staves), progress
  onnxruntime/__init__.py       #   the part of the onnxruntime API homr uses, on top of onnxruntime-web
scripts/
  build-engine.py               # builds public/partpracticeplayer/engine/<version>/, vendor/, THIRD_PARTY_LICENSES.md
  build-ja.mjs  build-pages.mjs  pages/   # pages/<slug>.mjs: one article or info page each (English and Japanese)
  update-third-party-licenses.mjs
  og-image.html  render-og-image.mjs  render-icons.mjs
wrangler.jsonc                  # Cloudflare Workers (static assets, route ktkwmr.com/partpracticeplayer*)
CLAUDE.md                       # instructions for Claude Code
docs/baseline-status.md         # status of the shared web app baseline items
docs/handoff.md                 # the plan (requirements, acceptance criteria)
tests/                          # unit tests (score-model, parts, note-names); tests/scores/: choral test scores and images
```

This is the twelfth app on `ktkwmr.com`. Its Worker only serves `/partpracticeplayer/*`; the domain root (`/`, `robots.txt`, the root `sitemap.xml`, and 404 for other paths) belongs to the `ktkwmr-home` Worker ([ktkwmr/ktkwmr.com](https://github.com/ktkwmr/ktkwmr.com)), so this app does not depend on any other app.
`ktkwmr.com` の 12 本目のアプリです。この Worker は `/partpracticeplayer/*` だけを配信し、ドメイン直下は `ktkwmr-home` の Worker（ktkwmr/ktkwmr.com）が持っています。

When you load a script or data from a new external host, add it to the `Content-Security-Policy` in `public/_headers`, or the browser will block it. With COEP, a cross-origin script also needs CORS. Also update the privacy text.
新しい外部サイトからスクリプトやデータを読み込むときは、`public/_headers` の CSP にそのホストを追加してください。COEP のため、別オリジンのスクリプトは CORS も必要です。プライバシーの説明も同時に直します。

## Development / 開発

```sh
npx wrangler dev        # http://localhost:8787/partpracticeplayer/ (also runs the generators and applies _headers)
```

Use `wrangler dev` rather than a plain static server: the app needs the headers in `public/_headers` (CSP and the other security headers). `file://` does not work. After editing a file, restart `wrangler dev` (it keeps serving the old ETag). On Windows PowerShell, use `npx.cmd` if `npx` is blocked.
ふつうの静的サーバーではなく `wrangler dev` を使ってください（`_headers` の CSP などのヘッダーを本番と同じにするため）。`file://` では動きません。ファイルを編集したら `wrangler dev` を起動し直してください。

### Tests / テスト

```sh
npm install   # once: jsdom (test only; the app has no npm dependencies)
npm test      # unit tests of score-model.mjs, parts.mjs, note-names.mjs (tests/, with the scores in tests/fixtures/)
```

The **Test** workflow runs them on every pull request and push to `main`, and checks that the generated pages are up to date. The reading engine, display, and playback are checked by hand in Chromium (see CLAUDE.md); `tests/scores/` has choral scores (Old Hundredth, public domain) as MusicXML and as images to read in the app and compare part by part.
GitHub Actions の **Test** が、PR と `main` への push のたびに単体テストと生成ファイルの確認を行います。読み取り・表示・再生は Chromium で手動確認します（CLAUDE.md 参照）。

### Rebuilding the engine / エンジンの作り直し

The engine files are committed, so normal changes do not need this. To update homr, Pyodide, onnxruntime-web, Tesseract.js, OpenSheetMusicDisplay, or PDF.js:

1. Change the versions at the top of `scripts/build-engine.py`. If anything in `engine/` changes, also bump `VERSION` there and `ENGINE_VERSION` in `omr-worker.mjs` (and the `engine/<version>/` paths and the cache name in `index.html`), so browsers download the new engine instead of using the cached one.
2. `pip install onnx onnxruntime` and run `python3 scripts/build-engine.py` (downloads ~400 MB into `.engine-cache/`, which is ignored by Git). Delete the old `engine/<version>/` folder.
3. Check the results on several scores (scan and photo) before publishing; the int8 quantization was only verified for homr 0.7.0.

エンジンのファイルはコミットしてあるので、ふだんは不要です。ライブラリを更新するときは、`scripts/build-engine.py` の先頭のバージョンを変え、エンジンの中身が変わるなら `VERSION`・`omr-worker.mjs` の `ENGINE_VERSION`・`index.html` の `engine/<version>/` とキャッシュ名も上げてから、`python3 scripts/build-engine.py` を実行します（`pip install onnx onnxruntime` が必要）。公開前に複数の楽譜（スキャン・写真）で結果を確かめてください。int8 量子化は homr 0.7.0 でだけ確認しています。

## Deploy / デプロイ

The app is served with Cloudflare Workers static assets. With Workers Builds connected to this repository, a push to `main` deploys automatically, and other branches get preview builds. To deploy by hand: `npx wrangler deploy`.

## Generated files / 生成ファイル

Edit only `public/partpracticeplayer/index.html`, `omr-worker.mjs`, `score-model.mjs`, `parts.mjs`, `note-names.mjs`, `editor.mjs`, `export.mjs`, `sw.js`, `engine/python/`, `scripts/`, and `tests/`. These files are generated and must not be edited by hand:

- `public/partpracticeplayer/ja/index.html` – from `index.html` (Japanese `<head>` in `scripts/build-ja.mjs`, UI text from `I18N.ja`)
- the guide articles, `about/`, `privacy/`, their `ja/` versions, and `sitemap.xml` – from `scripts/pages/`
- `engine/<version>/`, `vendor/`, `THIRD_PARTY_LICENSES.md` – from `scripts/build-engine.py`

```sh
node scripts/build-ja.mjs             # regenerate ja/index.html
node scripts/build-pages.mjs          # regenerate the articles, info pages, and sitemap.xml
node scripts/build-ja.mjs --check     # exit 1 if out of date (same for build-pages.mjs)
python3 scripts/build-engine.py --check  # check that every engine file is present and under 25 MiB
python3 scripts/build-engine.py --homr-only  # only engine/python/ changed: rebuild homr.zip and the manifest
```

The first two run automatically on `wrangler deploy` / `wrangler dev` and on push to `main` (GitHub Actions).
編集するのは `index.html`・`omr-worker.mjs`・`score-model.mjs`・`parts.mjs`・`note-names.mjs`・`editor.mjs`・`export.mjs`・`sw.js`・`engine/python/`・`scripts/`・`tests/` だけです。日本語ページ・情報ページ・`sitemap.xml` は生成ファイル、`engine/`・`vendor/`・`THIRD_PARTY_LICENSES.md` は `scripts/build-engine.py` が作ります。

## Images / 画像

```sh
npm install --no-save playwright && npx playwright install chromium
node scripts/render-og-image.mjs      # og-image.png from scripts/og-image.html
node scripts/render-icons.mjs         # PNG icons from icons/icon.svg
```

The articles have no screenshots yet. / 記事の画面写真はまだありません。

## Guide articles / ガイド記事

| Slug | Article |
|---|---|
| `guide` | How to use the app / 使い方ガイド |
| `learn-your-part` | How to learn your choir part / 合唱の音取りのやり方 |
| `faq` | FAQ / よくある質問 |

Values that the app also uses (the default tempo, the speed range, the number of files read at once) are read from `index.html` by `scripts/pages/parts.mjs`, so the articles follow the app. Article changes go through a pull request and are read on the preview URL before merging (`docs/article-review.md`).
アプリと共通の値（既定のテンポ・テンポのスライダーの範囲・一度に読み取れるファイル数）は `index.html` から読み込みます。記事の変更は PR のプレビューで人が読んでからマージします（`docs/article-review.md`）。

## License / ライセンス

[GNU Affero General Public License v3](LICENSE) © 2026 ktkwmr — the same license as [homr](https://github.com/liebharc/homr), whose code runs in the app. The libraries the app includes and their licenses are listed in [`THIRD_PARTY_LICENSES.md`](public/partpracticeplayer/THIRD_PARTY_LICENSES.md).

アプリの中で動く [homr](https://github.com/liebharc/homr) に合わせ、[GNU AGPL v3](LICENSE) で公開しています。同梱しているライブラリとそのライセンスは [`THIRD_PARTY_LICENSES.md`](public/partpracticeplayer/THIRD_PARTY_LICENSES.md) にあります。
