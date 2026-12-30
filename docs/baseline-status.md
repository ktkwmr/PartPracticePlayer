# ベースラインの実施状況（Part Practice Player）

基準: WEBAPP_BASELINE.md（最終更新 2026-10-21 版）
状態: ✅ 実装済み / ⚠️ 一部 / ❌ 未実装 / 👤 待ち（人間の作業） / — 対象外

## 0. 変数

| 変数 | 値 |
|---|---|
| アプリ名 | Part Practice Player |
| スラッグ | `partpracticeplayer` |
| ドメイン | `ktkwmr.com`（12 本目のアプリ。§0 の **A**: 別 Worker + Route `ktkwmr.com/partpracticeplayer*`） |
| リポジトリ | `ktkwmr/PartPracticePlayer`（作成済み。2026-11-29 に Sheet Music Player からコピー） |
| 運営者・問い合わせ | ktkwmr / GitHub Issues |
| 言語 | en（既定）+ ja（`/ja/`） |
| Web Analytics token | ほかのアプリと同じ |
| ライセンス | **AGPL-3.0**（homr に合わせた。ベースラインの MIT とは異なる） |

## 1. アカウント

| # | 項目 | 状態 | メモ |
|---|---|---|---|
| 1-1〜1-3, 1-5, 1-6 | アカウント類・開発環境 | ✅ | 既存アプリで実施済み |
| 1-4 | Claude の GitHub App にリポジトリを許可 | ✅ | このセッションから push・PR できた（2026-11-29） |
| 1-8 | Cloudflare の GitHub App にリポジトリを許可 | ✅ | 2026-11-30 |

## 2. 土台とホスティング

| # | 項目 | 状態 | メモ |
|---|---|---|---|
| 2-1 | wrangler.jsonc | ✅ | `routes`・`workers_dev: false`・`preview_urls: true`・`previews: {}` |
| 2-2 | `/` → `/<slug>/` の転送 | — | ドメイン直下は `ktkwmr/ktkwmr.com` |
| 2-3 | 404.html | ✅ | `wrangler dev` で `/partpracticeplayer/` 以下の不明な URL が 404 になることを確認 |
| 2-4 | .gitignore | ✅ | `.engine-cache/`（エンジン作成用のダウンロード）も除外 |
| 2-5 | .gitattributes（LF） | ✅ | |
| 2-6 | 生成スクリプトの `--check` | ✅ | `build-ja.mjs`・`build-pages.mjs`・`build-engine.py --check`（ファイルの有無と 25MiB 以下） |
| 2-7 | README（英日） | ✅ | 動作環境・仕組み・エンジンの作り直しも記載 |
| 2-8 | LICENSE | ✅ | AGPL-3.0（homr のライセンス本文） |
| 2-9 | CLAUDE.md | ✅ | |
| 2-10 | バージョン番号なし・キャッシュ名固定 | ✅ | 画面にバージョンは出さない。エンジンだけはフォルダ名でバージョン管理（`engine/v4/`、中身を変えたら上げる） |
| 2-11 | Cloudflare に接続・ルート設定 | ✅ | 2026-11-30 に Workers Builds に接続。ルート `ktkwmr.com/partpracticeplayer*` は本番デプロイで登録（2026-12-01 に本番で開けることを確認） |
| 2-13 | 自動デプロイの確認 | ✅ | 2026-12-01、PR #1・#2 のマージ後の本番デプロイを人が確認 |
| 2-14 | 2 つ目以降のアプリの設定 | ✅ | sitemap は `public/partpracticeplayer/sitemap.xml`。`Sitemap:` 行は `ktkwmr/ktkwmr.com` の `robots.txt` に記載済み |
| 2-15 | トップページ | — | `ktkwmr/ktkwmr.com`（ChordTransposer から分離） |
| 2-16 | トップページへのアプリの追加 | ✅ | `ktkwmr/ktkwmr.com` の `home.mjs` に `ICON`・`APPS` を記載（2026-12-01 に ktkwmr.com #22 をマージ） |

## 3. PWA

| # | 項目 | 状態 | メモ |
|---|---|---|---|
| 3-1 | manifest.json | ✅ | |
| 3-2 | アイコン一式 | ✅ | |
| 3-3 | PWA/iOS 用 meta | ✅ | |
| 3-4 | sw.js（ネットワーク優先） | ✅ | 例外: 読み取りエンジン（`engine/`）はキャッシュ優先。`omr-worker.mjs` が専用のキャッシュ `partpracticeplayer-engine-<version>` に保存し、sw.js はそこから返すだけ（130MB を二重に持たない） |
| 3-5 | SW 登録 | ✅ | |
| 3-6 | `file://` 不可の説明 | ✅ | README |
| 3-7 | インストールの案内 | ❌ | 任意 |
| 3-8 | アイコン PNG の生成 | ✅ | `scripts/render-icons.mjs` |

## 4. 多言語

| # | 項目 | 状態 | メモ |
|---|---|---|---|
| 4-1 | I18N と data-i18n | ✅ | |
| 4-2 | 言語の決め方 | ✅ | |
| 4-3 | 日本語ページの自動生成 | ✅ | |
| 4-4 | 日本語の検索用タイトル・説明 | ✅ | 「合唱の楽譜を撮るだけで音取り・パート練習（無料・スマホ対応）― パート練習プレイヤー」（`scripts/build-ja.mjs`。2026-12-01 に人が確認） |
| 4-5 | 和文の lang 固定 | — | 和文を表示する部分はない |

## 5. SEO と SNS 表示

| # | 項目 | 状態 | メモ |
|---|---|---|---|
| 5-1〜5-3 | title・description・canonical・hreflang・OGP | ✅ | |
| 5-4 | og-image.png | ✅ | `scripts/og-image.html` から生成 |
| 5-5 | JSON-LD | ✅ | `browserRequirements` に JSPI が必要なこと（動作確認は PC の Chrome・Edge、Firefox 153・Safari 27 は未確認） |
| 5-6 | robots.txt・sitemap | ✅ | sitemap は生成済み。robots.txt は `ktkwmr/ktkwmr.com` に記載 |
| 5-7 | h1 | ✅ | |
| 5-8 | 見えるテキスト | ✅ | 冒頭の説明と、撮影のコツ |
| 5-10 | アプリごとの sitemap | ✅ | |

## 6. セキュリティヘッダー

| # | 項目 | 状態 | メモ |
|---|---|---|---|
| 6-1, 6-2 | `_headers`・CSP の基本形 | ✅ | `wasm-unsafe-eval`（エンジン）、`worker-src 'self' blob:`、`media-src blob:`（Web カメラ）。COOP `same-origin` + COEP `credentialless` + CORP `same-origin`（スレッドで高速化） |
| 6-3 | 外部ホストの CSP | ✅ | 外部は Cloudflare Web Analytics だけ。ライブラリはすべて自サイトから配信。Zaraz（GA4）は同じオリジンの `/cdn-cgi/zaraz/` なので CSP は変えていない |
| 6-4 | CSP 違反 0 件 | ✅ | `wrangler dev` + Chromium で、読み取り・表示・再生・PDF・カメラ・About を通して違反 0 件。例外として Tesseract.js のワーカー 1 ファイルだけ `unsafe-eval` を許可（`_headers` にコメント） |
| 6-5 | Permissions-Policy | ✅ | `camera=(self)`（写真を撮る） |

## 7. プライバシー・法務

| # | 項目 | 状態 | メモ |
|---|---|---|---|
| 7-1 | アプリ内のプライバシー | ✅ | 楽譜を送らないこと、カメラ、保存するデータ |
| 7-2 | プライバシーポリシー | ✅ | 制定日 2026-10-22 |
| 7-3 | 運営者情報 | ✅ | 免責（読み取り結果の正確さ・楽譜の利用）、AGPL と homr |
| 7-4 | 問い合わせ窓口 | ✅ | メール（ktkwmrdev@gmail.com）と GitHub Issues。about・privacy・アプリ内の説明に記載 |
| 7-5 | 文言のそろえ | ✅ | |
| 7-6 | 例のコンテンツ | — | サンプルの楽譜は置かない（ユーザーの要望で削除）。空の画面に使い方の説明を出す |
| 7-7 | 外部リンクの確認 | 👤 待ち | |

## 8. ライセンス

| # | 項目 | 状態 | メモ |
|---|---|---|---|
| 8-1 | THIRD_PARTY_LICENSES.md | ✅ | `scripts/build-engine.py` が 15 ライブラリの本文を書く（CDN ではなく自サイト配信のため） |
| 8-2 | 更新スクリプト・Actions | ✅ | CDN の URL を探すスクリプトは、自サイト配信の `engine/`・`vendor/` を対象外にした |
| 8-3 | About で表示 | ✅ | |
| 8-4 | バージョン固定・遅延読み込み | ✅ | すべてバージョン固定。エンジン・OSMD・PDF.js は使うときだけ読み込む |

## 9. 共通 UI

| # | 項目 | 状態 | メモ |
|---|---|---|---|
| 9-1 | 設定メニュー | ✅ | 使い方・ガイド・記事（`/guide/` へのリンク）・プライバシー・このアプリについて |
| 9-2 | 使い方 | ✅ | |
| 9-3 | 状態の保存 | ✅ | 開いている楽譜（localStorage）と最近の楽譜 10 曲（IndexedDB）。MusicXML・タイトル・ファイル名・テンポ・移調。新しいファイルではテンポを楽譜の値に戻す |
| 9-4 | スマホ対応 | ⚠️ | 390px で横スクロールなし。ただし読み取りエンジンの動作確認は PC の Chrome・Edge のみ（JSPI が必要。JSPI のないブラウザでは案内を表示）。Android の Chrome などは JSPI があり動き出すが未確認（メモリ不足の可能性） |
| 9-5 | `accept` | ✅ | 「ファイルを選ぶ」は `accept` なし（どのファイルも選べ、中身で画像・PDF を判定）。「写真を撮る」はスマホではカメラ、PC では Web カメラ |
| 9-6, 9-7 | 印刷・保存 | ✅ | 楽譜の下のボタン（Note Namer と同じ配置）で MusicXML・MIDI・MP3 の保存（`a[download]`）と Web Share（URL と MusicXML。添付できなければ保存してリンクだけ共有）。印刷はなし |
| 9-8 | アクセシビリティ | ✅ | |
| 9-9 | 自動テスト | ⚠️ | `score-model.mjs` の単体テスト（`npm test`、Actions の Test）。読み取りエンジン・表示・再生は Playwright での手動 E2E のみ |
| 9-10 | 押したときの反応 | ✅ | |
| 9-11 | ダイアログのフォーカス | ✅ | |
| 9-12 | ステータスバーのにじみ | ⚠️ | PC・タブレットはヘッダーを sticky に。スマホ（幅 900px 以下・高さ 520px 以下）は楽譜を広く見せるためヘッダーをスクロールさせ、代わりに `body::before`（高さ `env(safe-area-inset-top)`、不透明、sticky）を上端に置き、その下に再生・停止の行だけを sticky にしている。iPhone 実機での効果は未確認 |
| 9-15 | 再生コントロール | ✅ | ▶／❚❚ をアイコンだけで切り替え、■ で止めて最初（ループ中はループの最初）に戻る。Space・Home（#17） |
| 9-18 | 関連アプリへのリンク | ✅ | メイン機能の下の `<nav class="related">` に 3 つ。つながりの強い Sheet Music Player・Vocal Ladder（定義は webapp-baseline の `related-apps.json`、`node scripts/related-apps.mjs` で写す）と、`/more-apps.js`（ktkwmr/ktkwmr.com）がランダムに選ぶほかのアプリ（2026-12-30） |

## 10〜15

| # | 項目 | 状態 | メモ |
|---|---|---|---|
| 10-1 | 生成の仕組み | ✅ | `scripts/pages/<slug>.mjs`（英日を別々に書く）、共通部品は `parts.mjs` |
| 10-2 | 最初の記事 | ✅ | 使い方ガイド・合唱の音取りのやり方・FAQ（3 本）。人の内容確認は PR のプレビューで（2026-12-01 に確認済み） |
| 10-3 | 表は計算で | ✅ | 速度記号の表はアプリの `TEMPO_TERMS` から（範囲外ならビルドが止まる）。撮り方の比較表は実測（`photo-results.json`） |
| 10-4 | 画面写真 | ❌ | まだない（Sheet Music Player の `render-guide-images.mjs` は持ってきていない） |
| 10-5 | 導線 | ✅ | 記事末尾の「アプリを開く」、フッターに全記事、日英切り替え。アプリ側は設定メニューと「使い方」の 2 か所 |
| 10-6 | 公開前の UX レビュー | ⚠️ | アプリは 390px（Playwright の Chromium）で確認。記事は未確認 |
| 10-7 | 人間の内容確認 | ✅ | 2026-12-01、PR #1・#2 のプレビューで人が確認してマージ（`docs/article-review.md`） |
| 11-1〜11-3 | Web Analytics | ✅ | 同じ token |
| 11-4 | 本番での beacon 確認 | ✅ | 2026-12-01 に人が確認（このアプリは COEP を使っていない） |
| （追加） | Zaraz + GA4（同意したときだけ） | ✅ | 実装済み（`docs/analytics.md`、ベースライン §17）。GA4 のカスタム定義（`role`・`acc`・`split`・`parts`・`voices`）は 2026-12-01 に人が登録。Configuration Rule は削除済み、`reason`・`times` も登録済み（2026-12-05 にユーザーが確認） |
| 12-1, 12-2 | Actions | ✅ | |
| 13 | 公開直前の確認 | ✅ | 2026-12-01: 本番の動作・iPhone の実機・GitHub の About（Description・Website・Topics）・SNS のカード・PWA とオフラインを人が確認 |
| 14 | Search Console など | ✅ | 2026-12-01: Search Console と Bing に `/partpracticeplayer/sitemap.xml` を送信、`/partpracticeplayer/`・`/ja/` のインデックス登録をリクエスト、AI クローラーの設定を確認。14-5 外部での紹介・14-6 検索語を見た改善はこれから |
| 15 | 広告 | 🚧 | 2026-11-29: AdSense のアカウント作成（パブリッシャー ID `pub-5703073140543525`、サイト `ktkwmr.com`）。アプリの画面にだけ `adsbygoogle.js` を入れ、CSP・プライバシーの説明を更新。広告の枠（他サイトの iframe）が COEP の下では出ないので COOP/COEP を外した（エンジンは 1 スレッドなので影響なし）。形式は自動広告のアンカー広告だけ（自前の固定枠は AdSense では PC の幅 300px 以下のみ、オートリフレッシュは禁止）。`ads.txt`・確認用の meta は `ktkwmr/ktkwmr.com`。審査待ち |

## このアプリで見つかった、ベースラインに足す候補

- 大きなファイル（WebAssembly・モデル）を配信するアプリ: Cloudflare Workers の 1 ファイル 25MiB 制限、キャッシュ優先の専用キャッシュ、バージョン付きフォルダ。
- `SharedArrayBuffer`（スレッド）が要るアプリ: `_headers` に COOP/COEP。COEP は `credentialless` にすると Web Analytics の beacon をそのまま使える。
- Playwright で検証するときは、毎回新しいプロファイルを使う（Cache Storage・IndexedDB の古いデータで結果が変わる）。
- `<base href>` を使う生成ページ（`ja/index.html` など）では、JS で URL を組み立てるときに `location.href` ではなく `document.baseURI` を基準にする。このアプリでは日本語ページで PDF.js のワーカーと Tesseract.js が 404 になり、PDF が開けずテンポも読めていなかった。
- COEP のページで、Service Worker がキャッシュから作り直したレスポンスでワーカーのスクリプトを返すと、COEP ヘッダーがないためワーカーが起動しない。キャッシュに入れるときに元のヘッダーを残すか、返すときに付ける。
- 記事の画面写真や比較表は、同じ見本から Playwright で作り直せるスクリプトにしておく（`render-guide-images.mjs`）。実測値を本文で言葉にするときは、値が変わったらビルドが止まるようにする。
- 実際に E2E で 2 回目以降の訪問（Service Worker が制御している状態）と日本語ページも通す。初回・英語だけの確認では上の 2 つは見つからなかった。
- Zaraz + GA4: 「Auto-inject script」を切って `<script src="/cdn-cgi/zaraz/i.js">` を手で書くと、同じドメインのアプリごとに入れられる（プライバシーの説明を直したアプリから順に）。Service Worker は `/cdn-cgi/` を素通しにする。workers.dev のプレビューと `wrangler dev` には Zaraz がないので、計測は本番で確かめる。
