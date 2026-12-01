// How to use the app, step by step.
import { link, DEFAULT_BPM, MAX_FILES, BPM_RANGE } from "./parts.mjs";

export default {
  slug: "guide",
  published: "2026-11-29",
  en: {
    title: "How to Practice Your Choir Part from a Photo of the Score (Guide)",
    heading: "How to practice your choir part from a photo of the score",
    nav: "How to use Part Practice Player",
    description: "Step-by-step guide to Part Practice Player: photograph a choral score (or open a PDF or MusicXML file), choose your part, hear it louder than the others, slow it down, loop the hard measures, show note names, fix reading mistakes, and save an MP3 for your choir.",
    body: () => `
<p class="lead">Part Practice Player turns a photo of a choral score into a practice track for your own part. It reads the notes in your browser, sorts them into parts (soprano, alto, tenor, bass, accompaniment …), and plays your part louder than the others — or on its own, or everything except yours. It works on phones and computers, and it is free.</p>

<nav class="toc" aria-label="Contents"><b>Contents</b><ol>
  <li><a href="#need">What you need</a></li>
  <li><a href="#open">Photograph or open the score</a></li>
  <li><a href="#read">Wait for the reading</a></li>
  <li><a href="#part">Choose your part</a></li>
  <li><a href="#play">Play, and choose how the parts are heard</a></li>
  <li><a href="#speed">Tempo, loop, and note names</a></li>
  <li><a href="#fix">Fix reading mistakes</a></li>
  <li><a href="#save">Save an MP3 for your choir</a></li>
  <li><a href="#kinds">Which scores work</a></li>
  <li><a href="#trouble">When it does not work</a></li>
</ol></nav>

<h2 id="need">What you need</h2>
<ul>
  <li><b>A phone or a computer.</b> Tested on Safari on iPhone (iOS 27.2 or later), Chrome on Android, and Chrome or Edge (137 or later) on a computer. The reading engine needs a browser feature called JavaScript Promise Integration (JSPI); browsers without it show a message instead.</li>
  <li><b>An internet connection the first time.</b> The app downloads its reading engine once (about 130 MB). After that it starts right away and also works offline — even in airplane mode.</li>
  <li><b>Printed sheet music</b> in standard notation. Handwritten music, tablature, and chord charts cannot be read.</li>
</ul>
<p>There is no account and nothing to install. The score is read inside your browser and never uploaded.</p>

<h2 id="open">1. Photograph or open the score</h2>
<p>Press <b>Take a photo</b> and photograph the first page: straight on, in good light, with the whole page in the frame. Then add the next page the same way. The pages go into a numbered list (up to ${MAX_FILES} files); drag the handle to change the order. Press <b>Read the score</b> to read them in that order as one piece.</p>
<p>You can also <b>Choose a file</b>: photos and scans (JPEG, PNG, HEIC on iPhone, …), PDFs, or a MusicXML file. A MusicXML file (for example one downloaded from a choir library or exported from MuseScore) opens immediately and gives the most accurate result, because nothing has to be read from a picture.</p>

<h2 id="read">2. Wait for the reading</h2>
<p>A progress bar shows each step. Reading takes roughly 10 to 60 seconds per page, depending on the device and the number of staves; a choral score with many staves takes longer than a melody. The screen stays on while the app reads. You can cancel at any time.</p>

<h2 id="part">3. Choose your part</h2>
<p>When the score is read, the app asks <b>“Which part do you sing?”</b> and shows a button for each part it found:</p>
<ul>
  <li>Each staff becomes a part. When two voices share a staff (soprano and alto on one staff, or tenor and bass), they are split into an upper and a lower part. In a chord on one stem, the top note goes to the upper part and the lower note to the lower part; a single note goes to both, because both voices sing it.</li>
  <li>A piano accompaniment on two staves stays together as one part, “Accompaniment”.</li>
  <li>The names come from the score when they can be read (Soprano, S., Alto, Women, Men …); otherwise they are guessed from the number of parts and their range. Tap <b>✎</b> to rename a part.</li>
</ul>
<p>Tap your part. You can choose again at any time with <b>My part</b> above the score, or pick <b>Just listen to all the parts</b>.</p>

<h2 id="play">4. Play, and choose how the parts are heard</h2>
<p>Press <b>▶</b>. A blue cursor moves along the score, and your part is shown in blue. <b>❚❚</b> pauses and <b>■</b> stops and goes back to the beginning. Click a note to start from there.</p>
<p>Four buttons set how the parts are heard:</p>
<ul>
  <li><b>Mine louder</b>: your part clearly, the others softly — the usual way to learn a part.</li>
  <li><b>Mine only</b>: just your part.</li>
  <li><b>All but mine</b>: everything except your part (a “minus one”). Sing your part against the others to check that you can hold it.</li>
  <li><b>All</b>: every part at the same volume.</li>
</ul>
<p><b>Accompaniment</b> turns the piano on or off. <b>Mixer</b> opens one row per part with its volume, its sound (piano, organ, flute, or a soft voice), and mute (M) and solo (S) buttons. The sung parts start with the soft voice, a held sound that is easy to sing along with, and the accompaniment with the piano, so the voices stand out from the piano.</p>

<h2 id="speed">5. Tempo, loop, and note names</h2>
<ul>
  <li><b>Tempo</b>: <b>−5</b> / <b>+5</b>, typing a number, or the slider (${BPM_RANGE[0]}–${BPM_RANGE[1]}) change the tempo, even while it plays. It starts at the tempo of the score, which the app reads from the metronome mark or tempo word on the page and writes above the first measure (♩ = ${DEFAULT_BPM} when there is none), so you can always see how far you have slowed down.</li>
  <li><b>Loop</b>: tap Loop, then the first and the last measure on the score. Those measures repeat until you tap Loop again.</li>
  <li><b>Note names</b>: shows the names under the notes of your part — fixed Do (ド レ ミ / C D E) or movable Do (Do is the key note). Tap again to switch, or to turn them off.</li>
  <li><b>Metronome</b> and <b>Count-in</b> (one measure of clicks before the music starts) help you come in on time. <b>Transpose</b> moves everything up or down by semitones.</li>
</ul>
<p>For a way to use these step by step, see ${link("en", "learn-your-part", "how to learn your choir part")}.</p>

<h2 id="fix">6. Fix reading mistakes</h2>
<p>Reading a photo is never perfect: a note may be a step off, a rhythm may be wrong, or a note may land in the wrong part. Listen to your part and compare it with the page. To fix it, switch to <b>Fix notes</b>:</p>
<ul>
  <li>Each note is a box on a piano roll. Drag it up or down for the pitch, sideways for the timing, and drag its right edge for the length. Click an empty spot to add a note; right-click (or select and press Delete) to remove one.</li>
  <li>Choose the part to edit with the buttons at the top. To move notes to another part, select them (drag over them) and choose the part in <b>Move selected notes to…</b>.</li>
  <li>Measures marked <b>!</b> did not add up when they were read; check them first.</li>
</ul>
<p>Press ▶ while you edit to hear the change right away. Back in <b>Score</b>, the score is drawn again with your changes.</p>

<h2 id="save">7. Save an MP3 for your choir</h2>
<p><b>Save MP3</b> records exactly what you hear — for example the alto part louder and slowed down — so you can send it to the other altos or play it in the car. <b>Save MIDI</b> saves one track per part, and the MusicXML file opens in MuseScore and other notation apps. <b>Share</b> sends the app's link with the MusicXML file. The last 10 scores are kept under <b>Recent scores</b>, with your part, names, and mix.</p>

<h2 id="kinds">Which scores work</h2>
<ul>
  <li><b>Choir with piano</b> (each voice on its own staff, or two voices per staff): the voices become parts and the piano becomes the accompaniment. This is what the app is made for.</li>
  <li><b>Hymn style</b> (soprano and alto on the upper staff, tenor and bass on the lower): four parts.</li>
  <li><b>Piano music</b>: right hand and left hand, for practicing one hand.</li>
  <li><b>Band and ensemble parts</b>: one part per staff. Transposing instruments are played as written.</li>
  <li><b>A single melody</b>: played as one part. To simply hear a score, <a href="/sheetmusicplayer/">Sheet Music Player</a> works well too.</li>
</ul>

<h2 id="trouble">When it does not work</h2>
<ul>
  <li><b>No staves were found</b>: take the photo again straight on, closer, in better light. Tablature and chord charts cannot be read.</li>
  <li><b>The parts are mixed up</b>: when a system changes the number of staves (a piano-only introduction, for example), the app matches the parts by their range; check the result and move notes in <b>Fix notes</b> if needed. Reading each page separately can also help.</li>
  <li><b>Out of memory</b> (more likely on a phone): close other tabs and read fewer pages at a time.</li>
  <li><b>No sound on an iPhone</b>: turn up the volume. The app plays even when the phone is in silent mode, but some older iOS versions may stay silent; then switch silent mode off.</li>
</ul>
<p>More answers are in the ${link("en", "faq", "FAQ")}.</p>
`,
  },
  ja: {
    title: "合唱の楽譜を撮るだけで音取り：パート練習プレイヤーの使い方",
    heading: "パート練習プレイヤーの使い方（合唱の音取り）",
    nav: "使い方ガイド",
    description: "パート練習プレイヤーの使い方。合唱の楽譜を写真に撮る（PDF・MusicXML も可）と、パートごとに分けて再生。自分のパートを選んで大きく鳴らし、テンポを落としたり、難しい小節をくり返したり、ドレミを表示したりして音取りができます。読み取りミスの直し方、合唱団で共有する MP3 の作り方も。",
    body: () => `
<p class="lead">パート練習プレイヤーは、合唱の楽譜の写真から、自分のパートの音取り音源を作るアプリです。ブラウザの中で音符を読み取り、ソプラノ・アルト・テノール・バス・伴奏などのパートに分けて、自分のパートを大きく、ほかを小さく鳴らします。自分のパートだけ、自分以外（マイナスワン）にも切り替えられます。スマホ・PC のどちらでも、無料で使えます。</p>

<nav class="toc" aria-label="目次"><b>目次</b><ol>
  <li><a href="#need">必要なもの</a></li>
  <li><a href="#open">楽譜を撮る・開く</a></li>
  <li><a href="#read">読み取りを待つ</a></li>
  <li><a href="#part">自分のパートを選ぶ</a></li>
  <li><a href="#play">再生とパートの聞こえ方</a></li>
  <li><a href="#speed">テンポ・ループ・階名</a></li>
  <li><a href="#fix">読み取りミスを直す</a></li>
  <li><a href="#save">合唱団で共有する MP3 を作る</a></li>
  <li><a href="#kinds">使える楽譜</a></li>
  <li><a href="#trouble">うまくいかないとき</a></li>
</ol></nav>

<h2 id="need">必要なもの</h2>
<ul>
  <li><b>スマホか PC。</b>動作を確認しているのは、iPhone の Safari（iOS 27.2 以降）、Android の Chrome、PC の Chrome・Edge（137 以降）です。読み取りエンジンには JavaScript Promise Integration（JSPI）というブラウザの機能が必要で、ないブラウザでは案内を表示します。</li>
  <li><b>初回だけインターネット接続。</b>読み取りエンジン（約 130MB）を一度だけダウンロードします。2 回目からはすぐに始まり、オフライン（機内モード）でも使えます。</li>
  <li><b>印刷された楽譜</b>（五線譜）。手書きの楽譜、TAB 譜、コード譜は読み取れません。</li>
</ul>
<p>登録もインストールも要りません。楽譜はブラウザの中で読み取り、アップロードしません。</p>

<h2 id="open">1. 楽譜を撮る・開く</h2>
<p>「写真を撮る」を押して、1 ページ目を撮ります。正面から、明るい場所で、ページ全体が入るように撮ってください。続けて次のページも同じように追加します。ページは番号付きの一覧に並び（${MAX_FILES} ファイルまで）、ハンドルをドラッグすると順番を変えられます。「楽譜を読み取る」を押すと、並んだ順に 1 曲として読み取ります。</p>
<p>「ファイルを選ぶ」から、写真やスキャン（JPEG・PNG、iPhone の HEIC など）、PDF、MusicXML も開けます。MusicXML（合唱曲のライブラリからダウンロードしたものや、MuseScore で書き出したもの）は画像からの読み取りがいらないので、すぐに開けて、いちばん正確です。</p>

<h2 id="read">2. 読み取りを待つ</h2>
<p>進み具合がバーで表示されます。端末の性能と段の数によって、1 ページ 10〜60 秒ほどかかります。段の多い合唱譜は、単旋律より時間がかかります。読み取りのあいだは画面が消えないようにしています。途中でキャンセルもできます。</p>

<h2 id="part">3. 自分のパートを選ぶ</h2>
<p>読み取りが終わると「あなたのパートは？」と聞かれ、見つかったパートのボタンが並びます。</p>
<ul>
  <li>段ごとに 1 つのパートになります。1 段に 2 声部が書かれているとき（ソプラノとアルトが 1 段、テノールとバスが 1 段など）は、上のパートと下のパートに分けます。1 本の符尾の和音は、上の音を上のパート、下の音を下のパートにします。音が 1 つだけのところは、両方のパートが同じ音を歌うものとして両方に入れます。</li>
  <li>2 段のピアノ伴奏は、まとめて 1 つの「伴奏」パートにします。</li>
  <li>パート名は、楽譜に書かれた名前（Soprano、S.、ソプラノ、女声、男声など）が読めればそれを使い、読めなければパートの数と音域から推定します。違うときは ✎ で名前を変えられます。</li>
</ul>
<p>自分のパートをタップしてください。あとから楽譜の上の「自分のパート」でいつでも選び直せます。「パートを選ばずに全体を聴く」もあります。</p>

<h2 id="play">4. 再生とパートの聞こえ方</h2>
<p>▶ を押すと、青いカーソルが楽譜の上を進み、自分のパートが青く表示されます。❚❚ で一時停止、■ で止めて最初に戻ります。音符をクリックすると、そこから再生します。</p>
<p>パートの聞こえ方は 4 つのボタンで切り替えます。</p>
<ul>
  <li><b>自分を強調</b>：自分のパートをはっきり、ほかのパートを小さく。音取りのふつうの使い方です。</li>
  <li><b>自分のみ</b>：自分のパートだけ。</li>
  <li><b>自分以外</b>：自分のパート以外（マイナスワン）。ほかのパートに合わせて歌い、自分のパートを保てるか確かめます。</li>
  <li><b>全体</b>：すべてのパートを同じ音量で。</li>
</ul>
<p>「伴奏」でピアノ伴奏のあり・なしを切り替えます。「ミキサー」を開くと、パートごとに音量、音色（ピアノ・オルガン・フルート・やわらかい声）、消音（M）、ソロ（S）を設定できます。最初は、歌のパートが音の伸びる「やわらかい声」、伴奏がピアノなので、ピアノの中でも声のパートが聞き取りやすくなっています。</p>

<h2 id="speed">5. テンポ・ループ・階名</h2>
<ul>
  <li><b>テンポ</b>：<b>−5</b>／<b>+5</b>、数字の入力、スライダー（${BPM_RANGE[0]}〜${BPM_RANGE[1]}）で変えられます。再生中でも変えられます。最初は楽譜のテンポで始まります。楽譜のテンポはページのメトロノーム記号や速度記号から読み取り、楽譜の最初の小節の上に書きます（見つからないときは ♩ = ${DEFAULT_BPM}）。どれだけ遅くしているかが、いつでも見比べられます。</li>
  <li><b>ループ</b>：「ループ」を押してから、楽譜の上で最初の小節と最後の小節をタップします。もう一度「ループ」を押すまで、その小節をくり返します。</li>
  <li><b>階名</b>：自分のパートの音符の下にドレミを表示します。固定ド（ハ長調のドが常にド）と移動ド（調の主音をドとする）を切り替えられ、もう一度押すと消えます。</li>
  <li><b>メトロノーム</b>と<b>カウントイン</b>（再生の前に 1 小節ぶんクリック）で入りのタイミングをつかめます。<b>移調</b>で全体を半音ずつ上げ下げできます。</li>
</ul>
<p>これらを使った練習の進め方は、${link("ja", "learn-your-part", "合唱の音取りのやり方")}にまとめています。</p>

<h2 id="fix">6. 読み取りミスを直す</h2>
<p>写真からの読み取りは完全ではありません。音が 1 つずれたり、リズムが違ったり、音符が違うパートに入ったりすることがあります。自分のパートを聴きながら楽譜と見比べ、違うところは「読み取りを直す」で直します。</p>
<ul>
  <li>音符はピアノロールの四角で表示されます。上下にドラッグで音の高さ、左右でタイミング、右端をドラッグで長さを変えます。空いている所をクリックで追加、右クリック（または選んで Delete）で削除します。</li>
  <li>直すパートは上のボタンで選びます。音符を別のパートに移すときは、ドラッグで囲んで選び、「選んだ音符を移す先…」でパートを選びます。</li>
  <li><b>!</b> の付いた小節は、読み取ったときに拍の合計が合わなかった小節です。先に確かめてください。</li>
</ul>
<p>直しながら ▶ を押すと、その場で音を確かめられます。「楽譜」に戻ると、直した内容で楽譜を描き直します。</p>

<h2 id="save">7. 合唱団で共有する MP3 を作る</h2>
<p>「MP3（音声）で保存」は、聞こえているとおりの音（たとえば「アルトを強調・テンポを落として」）を MP3 にします。パートの仲間に LINE で送ったり、移動中に聴いたりできます。「MIDI で保存」はパートごとのトラックで、MusicXML は MuseScore などの楽譜ソフトで開けます。「共有」ではアプリのリンクと MusicXML を送れます。最近開いた 10 曲は、選んだパート・パート名・ミキサーの設定と一緒に「最近の楽譜」に残ります。</p>

<h2 id="kinds">使える楽譜</h2>
<ul>
  <li><b>合唱＋ピアノ伴奏</b>（各パート 1 段ずつ、または 1 段に 2 声部）：声のパートと伴奏に分けます。このアプリがいちばん得意な楽譜です。</li>
  <li><b>讃美歌型の 4 声</b>（上の段にソプラノとアルト、下の段にテノールとバス）：4 つのパートに分けます。</li>
  <li><b>ピアノ曲</b>：右手と左手に分けます（片手練習に）。</li>
  <li><b>吹奏楽・アンサンブルの楽譜</b>：段ごとに 1 パート。移調楽器は書かれた音のまま鳴ります。</li>
  <li><b>1 段だけの楽譜</b>：1 つのパートとしてそのまま再生します。楽譜を聴くだけなら <a href="/sheetmusicplayer/ja/">Sheet Music Player</a> も使えます。</li>
</ul>

<h2 id="trouble">うまくいかないとき</h2>
<ul>
  <li><b>五線が見つからない</b>：正面から、もっと近くで、明るい場所で撮り直してください。TAB 譜やコード譜は読み取れません。</li>
  <li><b>パートが入れ替わる・混ざる</b>：途中で段の数が変わる楽譜（前奏がピアノだけの段など）では、音域でパートを対応づけています。結果を確かめ、必要なら「読み取りを直す」で音符を移してください。ページを 1 枚ずつ読み取ると直ることもあります。</li>
  <li><b>メモリが足りない</b>（スマホで起きやすい）：ほかのタブを閉じ、一度に読み取るページを減らしてください。</li>
  <li><b>iPhone で音が出ない</b>：音量を上げてください。マナーモードでも音が出るようにしていますが、古い iOS では出ないことがあります。そのときはマナーモードを切ってください。</li>
</ul>
<p>ほかの質問は${link("ja", "faq", "よくある質問")}をご覧ください。</p>
`,
  },
};
