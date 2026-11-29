# Part Practice Player

楽譜の写真・画像・PDFを、ブラウザ内の光学楽譜認識（homr）で読み取り、五線譜の上をカーソルが進みながら再生する Web アプリ。公開 URL: https://ktkwmr.com/partpracticeplayer/ （日本語: /partpracticeplayer/ja/）
構成・開発・デプロイの詳細は README.md を参照。

## 共通ベースライン
- 独自機能以外の共通項目は ktkwmr/webapp-baseline（非公開）の WEBAPP_BASELINE.md に従う。
  セッションに無ければ add_repo（read。更新するときは push）で追加して読む。
- 各項目の状態は docs/baseline-status.md に記録する。
- どのアプリにも当てはまる新しい作業・設定・落とし穴が出てきたら、作業の最後に
  ベースラインへの追記案を出す（ユーザーが了承したらベースラインのリポジトリに PR）。
- 共通部分のファイル（`wrangler.jsonc`、`public/_headers`、`sw.js`、workflows など）を直したら、`webapp-baseline/templates/` の同じファイルも直す案を出す。
- 独自機能（読み取りエンジン・楽譜表示・再生・テンポ検出）の変更だけなら追記は不要。

## このアプリの値
- スラッグ: `partpracticeplayer` / ドメイン: `ktkwmr.com` / 言語: en（既定）+ ja（`/ja/`）
- 運営者: ktkwmr / 問い合わせ: ktkwmrdev@gmail.com（公開用）・GitHub Issues
- Cloudflare Web Analytics token: `5c53079cb9a64d819d1ca53e8533ca63`（ほかのアプリと同じサイト）
- ホスティング: Cloudflare Workers 静的アセット。ドメインの 4 つ目のアプリなので、別 Worker に Route `ktkwmr.com/partpracticeplayer*` だけを割り当てる（ベースライン §0 の A）。
  ドメイン直下（`/` のトップページ、`robots.txt`、ルートの `sitemap.xml`、ルートの 404）は別リポジトリ `ktkwmr/ktkwmr.com`（Worker `ktkwmr-home`、ルート `ktkwmr.com/*`）にある。ほかのアプリには依存しない。このアプリの sitemap は `/partpracticeplayer/sitemap.xml`。
- ライセンス: **AGPL-3.0**（ベースラインの MIT ではない）。アプリの中で homr（AGPL-3.0）の Python コードを配信・実行するため、同じライセンスにしている。
- 対応環境: 動作確認は PC の Chrome・Edge 137 以降、iPhone の Safari（iOS 27.2、読み取り → 再生まで。COEP `credentialless` の下でも動いた）、Android の Chrome。エンジンに JSPI が必要で、ないブラウザでは案内を出す（`supported` は `WebAssembly.Suspending` の有無で判定）。JSPI は Firefox 153・Mac／iPad の Safari 27 にも入ったが、これらでは未確認。動作を確かめたら README・記事（`guide`・`faq`）・アプリの文言（`err.unsupported`、JSON-LD の `browserRequirements`）を一緒に直す。

## ルール
- 手で編集するのは `public/partpracticeplayer/index.html`・`omr-worker.mjs`・`score-model.mjs`・`editor.mjs`・`export.mjs`・`usage-events.js`・`sw.js`、`engine/python/`、`scripts/`。
  生成ファイルは編集しない:
  - `public/partpracticeplayer/ja/index.html`、記事と情報ページ（`guide/` など・`about/`・`privacy/` とその `ja/`）、`sitemap.xml` → `node scripts/build-ja.mjs`・`node scripts/build-pages.mjs`（`--check` で確認）
  - `public/partpracticeplayer/guide/img/`、`scripts/pages/data/photo-results.json` → `node scripts/render-guide-images.mjs`（`npx wrangler dev` を起動してから。10〜20 分）
  - `public/partpracticeplayer/engine/<version>/`、`vendor/`、`THIRD_PARTY_LICENSES.md` → `python3 scripts/build-engine.py`（`--check` で確認）
- 画面の文言は `index.html` の `I18N`（en / ja）に書き、要素には `data-i18n` / `data-i18n-html` / `data-i18n-attr` を付ける。JS で作る文言は `t()` を使う。子要素を持つ要素に `data-i18n` は付けない（`build-ja.mjs` が止まる）。
- **読み取りエンジン（engine/<version>/）の中身を変えたら、必ずバージョンを上げる**（`build-engine.py` の `VERSION`、`omr-worker.mjs` の `ENGINE_VERSION`、`index.html` の `engine/<version>/` と `caches.has("partpracticeplayer-engine-<version>")`）。エンジンはキャッシュ優先なので、同じバージョンのまま中身を変えると利用者のブラウザは古いファイルを使い続ける。古いバージョンのフォルダは消す。
- homr の Python ファイルは変更しない。ブラウザ用の差し替えは `engine/python/smp_omr.py`（入口・進捗・タイトル OCR の無効化）と `engine/python/onnxruntime/`（onnxruntime-web への橋渡し）で行う。homr を更新したら、テスト用の楽譜（スキャン・写真、単旋律・大譜表）で結果を確かめる。int8 量子化は homr 0.7.0 でだけ確認済み。homr 0.7.1（認識モデル 509）と main（2026-11-20、モデル 566）を試したところ、1番／2番かっこは読めるようになった（Arabesque の写真で確認）が、`photo-tips` の写真のうち傾き・ぼけ・小さい写真で 0.7.0 より大きく悪くなった（傾き 91→62%、ぼけ 63→4%（4分音符を 8分音符と読み、拍子も読み違える）、小さい 100→88%。元の精度のモデルでも同じ）ので、上げていない。上げるときは、まずネイティブ（`pip install homr==<版>`）で `photo-tips` の写真を測る。
- iPhone・iPad では CPython（Pyodide）が WebKit の不具合よけに wasm-gc のトランポリンを使わず JavaScript のトランポリンに切り替え、JSPI が止まれなくなる（「JavaScript frames found between WebAssembly.Suspending and WebAssembly.promising」、2 回目以降は Pyodide が壊れて「undefined is not an object (evaluating 'l[0]')」）。`omr-worker.mjs` の `withoutAppleMobileCheck` で、`loadPyodide` の間だけ iOS の判定を外している。Pyodide を更新したら、`pyodide.asm.mjs` の `getPyEMTrampolinePtr` の判定が変わっていないか確かめる（Playwright の Chromium で iPhone の userAgent にすると再現・確認できる）。
- メモリ（iPhone で「メモリが足りなくなりました」が出やすい）: WebAssembly のヒープは一度増えると縮まないので、ピークを抑える。`omr-worker.mjs` で、homr がページごとに作る分割モデルのセッションを使い回し（作り直すと 1 回読むごとに増える）、onnxruntime のメモリアリーナ・メモリパターンを切り、分割モデルに 8 枚ずつ渡されるタイルを `SEGNET_BATCH`（2）枚ずつに分けて流し、ページを読むたびに Python の `gc.collect()` を呼ぶ。ページの画素は読む直前にキャンバスから取り出し、読んだらキャンバスを捨てる。メモリ不足のエラーのときは 1.5 秒待ってから新しいワーカーで 1 回だけ読み直す（Safari は止めたワーカーのメモリをすぐには返さないことがある）。メモリ不足のエラー表示にはエンジンのメッセージの最後の行を添える（`/memory|Out of bounds/` で判定しているので、本当にメモリ不足かを報告から確かめるため）。ファイルを 1 つ読み終えたら（成功・失敗とも）ワーカーを止める（`index.html` の `stopWorker`。止めないと 1 枚読んだあとも約 1.4GB を持ったままになり、次のファイルがその上に積まれて iPhone でメモリ不足になった）。onnxruntime-web（スレッド版のビルド）は最大 4GB の共有メモリ（`shared: true`）を作り、Safari は共有メモリの最大値ぶんを最初に確保するため、iPhone の PWA で起動し直した直後などに「no available backend found. ERR: [wasm] RangeError: Out of memory」で失敗した。`omr-worker.mjs` で `WebAssembly.Memory` を包み、共有メモリの最大を 1GB（`SHARED_MEMORY_MAX_PAGES`）に抑えている（写真 1 枚で約 200MB 使う）。onnxruntime を更新したら、`ort-wasm-*.mjs` がまだ `new WebAssembly.Memory` でメモリを作っているか確かめる。測り方: ワーカーの `WebAssembly.Memory` の大きさを Playwright で見る（Chromium、この写真 1 枚で Pyodide 約 330MB・onnxruntime 約 200MB）。int8 のモデルは活性の量子化の幅をバッチ全体で決めるので、`SEGNET_BATCH` を変えると読み取り結果が少し変わる（変えたら `render-guide-images.mjs --only photos` で測り直す）。
- Cloudflare Workers の静的アセットは 1 ファイル 25MiB まで。大きいモデルは `build-engine.py` で分割する（`--check` が超過を検出する）。
- PDF.js は 5.4 系に固定（5.5 以降は現行ブラウザにない `Map.prototype.getOrInsertComputed` を使う）。
- cross-origin isolation（COOP/COEP）は使わない（COEP があると AdSense の広告の枠（他サイトの iframe）が表示されない）。onnxruntime-web は `omr-worker.mjs` で 1 スレッドに固定していて、SharedArrayBuffer なしで動く（2026-11-29 に COOP/COEP のあり・なしで読み取り結果・速さ・メモリが同じことを確認）。複数スレッドにするには COOP/COEP が要るので、広告と両立しない（複数スレッドだと Pyodide の JSPI 経由の呼び出しで最初のモデル実行が終わらない。検証環境は 2 コアで `hardwareConcurrency - 1` = 1 になり再現しなかったので、スレッド数を変えるときは明示的に 4〜8 を指定して試す）。外部のスクリプトを足すときは CSP を直す。Tesseract.js のワーカーだけ `unsafe-eval` を許可している（同じファイル内のコメント参照）。
- 編集機能: `score-model.mjs` が MusicXML ⇄ 音符のリスト（24 tick/4分音符、小節は拍子から決める）を変換し、`editor.mjs` がピアノロールを描く。「楽譜」に戻るか保存するときに `buildXml` で MusicXML を作り直す（ヘッダー・パート・各小節の改行と小節線は元の XML から引き継ぎ、繰り返し記号と 1番／2番かっこは model の値で書き直し、歌詞・スラー等は消える）。`score-model.mjs` を変えたら `npm test`（`tests/score-model.test.mjs`。「読み込み → 書き出し → 読み込み」で音符が一致するか等）を通し、OSMD で描けることも確かめる。直した不具合や新しい機能にはテストを足す。
- homr は複数小節休符をふつうの 1 小節として読むことがある。`expandMultiRests` は `<multiple-rest>` が付いたときだけ小節を増やす。それ以外は編集画面の「小節を追加」で直してもらう。
- homr の認識モデルにはタイの記号がなく、タイはスラーとして出力される。読み取り結果は `slursToTies`（`score-model.mjs`）で「同じ譜表で隣り合う同じ高さの 2 音を結ぶスラー」をタイに直してから表示・再生する（直さないとタイの先の音符も鳴る）。MusicXML ファイルを開いたときは変換しない。
- homr はふつうの音符を 3 連符の音符（`<time-modification>` 3:2）として読むことがある（16分音符が 3 連の 16分音符になり、短く鳴る）。homr は 3 連符がそろったときだけ括弧（`<tuplet>`）を付けるので、読み取り結果は `fixStrayTuplets`（`score-model.mjs`）で「足りない小節の、括弧のない連符の音符」を元の長さに戻す。戻して小節がちょうど埋まるときだけ直す。MusicXML ファイルには使わない。
- homr は大譜表で、もう一方の譜表に戻るときの `<backup>` を書き落とすことがある（低音部の 4分音符の途中から始まる高音部の 8分音符が、その 4分音符のあとに回され、小節線を越えて遅れて鳴る）。1 小節で何か所も落とすことがある。読み取り結果は `fixVoiceOverflow`（`score-model.mjs`）で、声部が小節線を越える小節だけ、「音の長さの合計が小節の長さとちょうど同じ声部」の音符を書かれた順に頭から並べ直し、その小節を時刻順に書き直す（合計が合わない声部は読み違いなのでそのまま）。MusicXML ファイルには使わない。
- homr 0.7.0 は繰り返し記号・1番／2番かっこを再生ソフトが正しくたどれない形で書く（始まりの `|:` を右の小節線に書くので `:|` で曲の先頭に戻る。`:|` の直後の 1番かっこの終わりを音符のない小節に書き、大譜表では上下のパートで小節がずれる。1番かっこの終わりを読み落とすと 2番かっこも「1」になる）。読み取り結果は `fixRepeats`（`score-model.mjs`）で、`|:` を左の小節線に移し、音符のない小節を消し（小節線の記号は前の小節へ、ほかは次の小節へ。ほかのパートに音符がある 1 小節目は弱起として残す）、かっこを書き直す（`:|` で戻ったかっこのすぐ次のかっこは番号を 1 つ増やす）。新しい homr ではそれぞれ直っている。MusicXML ファイルには使わない。
- homr は 1番／2番かっこ（五線の上の細い線）をよく読み落とす（写真の楽譜で、`:|` は読めてもかっこが出ず、繰り返しのあとも 1番かっこを弾いた）。`:|` の直後に小節があるだけでは、かっこのないふつうの繰り返しと区別できないので推測はしない。読み取り結果に `<repeat` があるときは案内（`warn.repeats`）を出し、編集画面で小節番号を選んで `|:`・`:|`・`1.`・`2.` を付け外しできる（`model.measures` の `fwd`・`back`・`ending`。`buildXml` の `barlineXml` が元の小節線の記号を外して書き直す）。
- 再生の時刻は繰り返しを展開した時刻（OSMD のカーソルの `CurrentEnrolledTimestamp`）。小節の一覧（`timeline.measures`、メトロノーム・カウントイン・ループ）も弾く順に作り、同じ小節が何度も出る（`m` が楽譜の小節の番号）。
- `ja/index.html` には `<base href="/partpracticeplayer/">` がある。JS で URL を組み立てるときは `location.href` ではなく `document.baseURI` を基準にする（`location.href` だと `/ja/` の下を指して 404 になる）。動的 `import()` も `importApp("x.mjs")`（`document.baseURI` 基準の絶対 URL）を使う。Safari はインラインスクリプトの `import("./x.mjs")` を `<base>` ではなくページの URL から解決するので、日本語ページで 404 になる。
- 広告（Google AdSense、パブリッシャー ID `pub-5703073140543525`）: アプリの画面（`index.html`）の `<head>` でだけ `adsbygoogle.js` を読む（記事・about・privacy・404 には入れない）。形式は自動広告のアンカー広告だけ（AdSense の管理画面で設定。自前の広告枠を画面に固定するのは AdSense の規約で PC の幅 300px 以下に限られ、時間での入れ替え（オートリフレッシュ）は禁止）。`ads.txt` と、サイトの確認用の meta はドメイン直下（`ktkwmr/ktkwmr.com`）。CSP のホストは `public/_headers` のコメント参照。広告の Cookie と外部送信はプライバシーの説明（`privacy.mjs`、アプリ内の `privacy.body`、README）に書いている。
- 開いている楽譜は `localStorage` の `partpracticeplayer-state`、最近の楽譜（最大 10 曲）は IndexedDB の `partpracticeplayer-history` に保存する。どちらも読み込んだ値は `validScore` で検証してから使う。新しいファイルを開いたらテンポは楽譜の値に、移調は 0 に戻す。タイトルは MusicXML の `work-title`／`movement-title`、なければ読み込んだ日時（タイトルの OCR はしない）。
- 再生ボタンは共通ルール（ベースライン）どおり、▶／❚❚ のアイコンだけで切り替える一時停止と、■（停止して最初に戻る。ループ中はループの最初）。
- 移調: `state.xml` は移調前のまま持ち、表示・再生・書き出しは `transposeXml` を通す。編集画面は移調した高さで表示・再生する（`model` は移調前のまま。`editor.mjs` は「表示の高さ＝model の高さ＋移調」で描き、入力は移調分を引いて model に書く。再生は `source()` が移調を足す）。
- 書き出し（`export.mjs`）: MIDI と MP3。MP3 は聞こえているとおり（テンポ・パートの強調／消音・移調）に、アプリの音源を OfflineAudioContext で 20 秒ずつ作って lamejs（`vendor/lame.min.js`、LGPL-3.0、`build-engine.py` が配置）で変換する。共有は Web Share で URL と MusicXML を送り、ファイルを添付できないブラウザでは保存してから URL だけ共有（またはコピー）する。
- 保存・共有は楽譜の下のボタン（`#actions`。Note Namer と同じ配置: 共有・MP3・MIDI の大きなボタンと、その下の MusicXML の保存）。練習用のボタン（ループ・メトロノーム・カウントイン・パート・移調）はテンポの下に常に出し、「クリア」は再生の段の右端に置く。MusicXML の保存の隣に、同じドメインの別アプリ Note Namer（すべての音符に音名を付けて印刷するアプリ、ktkwmr/NoteNamer）へのリンク（`actNames`、新しいタブ。日本語ページは `/notenamer/ja/`）を置いている。リンクだけで、楽譜などのデータは渡さない（アプリ同士を依存させない）。
- 利用状況の計測（Cloudflare Zaraz → GA4、同意バナーで同意した人だけ）: `usage-events.js`（タップ・滞在時間）と `index.html` の `track()`（読み取り・書き出し）。楽譜の内容（タイトル・ファイル名・音符・画像・エラーの本文）は送らない。イベントを足したら `docs/analytics.md` の表と、送る内容を変えたらプライバシーの説明も直す。Zaraz は `wrangler dev`・プレビューにはないので、ローカルでは `/cdn-cgi/zaraz/i.js` を Playwright で差し替えて確かめる（`docs/analytics.md`）。
- 外部ホストを足したら `public/_headers` の CSP と、プライバシーの説明（`scripts/pages/privacy.mjs`、アプリ内の `privacy.body`、README）を同じ PR で直す。
- トップページ（https://ktkwmr.com/）のアプリ一覧に、このアプリの名前・説明・特徴を載せる（`ktkwmr/ktkwmr.com` の `scripts/pages/home.mjs` の `APPS`。アイコンは `ICON`。`public/robots.txt` の `Sitemap:` 行も）。ガイド記事を追加・改名・削除したとき、アプリ名・説明・アイコンを変えたときは、`ktkwmr/ktkwmr.com` に `home.mjs` を直す PR を別に出す（ベースライン §2-16）。
- アプリの下のフッター（`index.html` の `foot.guides`、英日）に記事の一覧を手で書いている（このアプリはアプリの下の説明に記事の一覧がないため。ベースライン §9-14）。記事を追加・改名・削除したら、ここも直す。
- 記事（ガイド）は 7 本（`scripts/pages/` の `guide`・`faq`・`photo-tips`・`fix-errors`・`tempo-markings`・`musicxml`・`what-is-omr`、一覧は README）。記事の追加・変更は PR のプレビューで人間が内容を確認してからマージする（ベースライン §10-7、`docs/article-review.md`）。
  - 記事の説明（ボタン名・手順・既定値）はアプリと合わせる。速度記号の表・既定のテンポ・一度に読み取れるファイル数（`MAX_FILES`）は `scripts/pages/parts.mjs` が `index.html` から読む。画面・文言・操作を変えたら、該当する記事と画面写真（`render-guide-images.mjs`）も直す。
  - `photo-tips` の表は実測値（`photo-results.json`）から作る。測り直して結果が本文と合わなくなると `build-pages.mjs` が止まるので、本文を直す。
  - 見本の楽譜は「歓喜の歌」（パブリックドメイン、`render-guide-images.mjs` で生成）。著作権のある曲・楽譜の画像は使わない。
- 作業はブランチ → PR → Cloudflare のプレビュービルド確認 → squash マージ。
- 本番サイト・Cloudflare 管理画面・外部 CDN にはこの環境から届かないことが多い。確かめられなかったことは「未確認」と書き、ユーザーに確認手順を伝える。
- 動作確認は `npx wrangler dev`（`_headers` が効く）＋ Playwright の Chromium で、テスト用の楽譜画像の読み取り → 表示 → 再生 → カーソルの移動と、MusicXML（.musicxml・.mxl）の読み込みまで通す。テスト用のブラウザプロファイルは使い回さない（Tesseract.js や Cache Storage に古いデータが残ると結果が変わる）。
