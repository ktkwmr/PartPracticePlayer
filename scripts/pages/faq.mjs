// Frequently asked questions (FAQPage structured data is made from `faq` by build-pages.mjs).
import { link, DEFAULT_BPM, MAX_FILES, BPM_RANGE } from "./parts.mjs";

const dl = (items) => `<dl class="faq">
${items.map((qa) => `<dt id="${qa.id}">${qa.q}</dt>\n<dd>${qa.a}</dd>`).join("\n")}
</dl>`;

const en = [
  { id: "phone", q: "Does it work on a phone? On an iPhone?", a: `<p>Yes — it is made for phones first. It is tested on Safari on iPhone (iOS 27.2 or later), Chrome on Android, and Chrome or Edge (137 or later) on a computer. The reading engine needs a browser feature called JavaScript Promise Integration (JSPI); browsers without it show a message. Firefox (153 or later) and Safari on a Mac or iPad (27 or later) have it too, but have not been tested yet. Reading needs about 2 GB of free memory, so an old phone may run out; then read fewer pages at a time.</p>` },
  { id: "free", q: "Is it free? Do I need an account?", a: `<p>It is free, with no account and no sign-up. The app shows ads (Google AdSense).</p>` },
  { id: "upload", q: "Is my score uploaded anywhere?", a: `<p>No. The photo, image, or PDF is read inside your browser and is never sent to a server. The last 10 scores (the notes as MusicXML, with the title, tempo, your part, and mix) are kept in your browser so you can open them again. See the <a href="/partpracticeplayer/privacy/">privacy policy</a>.</p>` },
  { id: "offline", q: "Does it work offline?", a: `<p>Yes, after the first visit. The first time, the app downloads its reading engine (about 130 MB) and keeps it. After that it starts, reads, and plays without a connection — in airplane mode too. Add it to your home screen to open it like an app.</p>` },
  { id: "time", q: "How long does reading take?", a: `<p>Roughly 10 to 60 seconds per page, depending on the device and the number of staves. A choral score with piano has many staves, so it is at the slow end. The screen stays on while it reads.</p>` },
  { id: "parts", q: "How does it find the parts?", a: `<p>Each staff becomes a part. When two voices share a staff (soprano and alto, tenor and bass, or a hymn written on two staves), they are split: where the voices are written separately, by voice; in a chord on one stem, the top note goes to the upper part and the lower note to the lower part; a single note goes to both, because both voices sing it. A piano part on two staves stays together as the accompaniment. Names come from the score (Soprano, S., Alto, Women, Men …) or are guessed from the range; tap ✎ to rename. Splitting two voices on one staff is where most mistakes happen, so check your part and use “Move selected notes to…” in Fix notes.</p>` },
  { id: "divisi", q: "My part splits into two notes (divisi). What happens?", a: `<p>When a part's own staff has an occasional chord (divisi), both notes stay in the part and are played. When a staff is shared by two voices throughout, it is split into two parts. If you want only the upper or lower note of a divisi, delete the other one in Fix notes.</p>` },
  { id: "what", q: "Which scores can it read?", a: `<p>Printed music in standard notation: choral scores with or without piano, hymns, piano music (split into right and left hand), and band or ensemble parts. Images (JPEG, PNG, HEIC on iPhone, …), PDFs, and MusicXML files can be opened, up to ${MAX_FILES} files at a time as one piece. Handwritten music, tablature, and chord charts cannot be read; for chord charts try <a href="/chordtransposer/">Chord Transposer</a>. Transposing instruments (B♭ clarinet …) are played as written.</p>` },
  { id: "wrong", q: "Some notes are wrong. How do I fix them?", a: `<p>Switch to <b>Fix notes</b> and drag the notes to the right pitch and length, add missing ones, or delete extra ones. Measures marked “!” did not add up when they were read, so check those first. A sharper, straighter photo, taken in good light with the whole page in the frame, avoids many mistakes. See the ${link("en", "guide", "guide")}.</p>` },
  { id: "tempo", q: "How do I slow it down? The tempo is wrong.", a: `<p>Yes. Lower the tempo with <b>−5</b>, by typing a number, or with the slider (${BPM_RANGE[0]}–${BPM_RANGE[1]}), even while it plays. Playing starts at the score's tempo, which is read from the metronome mark or a tempo word at the top of the first page and written above the first measure; when there is none it is ${DEFAULT_BPM}. If it was read wrong, just set the tempo you want.</p>` },
  { id: "lyrics", q: "Are the lyrics shown?", a: `<p>Lyrics cannot be read from a photo. When you open a MusicXML file whose parts need no splitting, its lyrics are kept and shown. When two voices on one staff are split into parts, the notes are written again and lyrics, slurs, and dynamics are not kept.</p>` },
  { id: "names", q: "Can it show Do Re Mi on my part?", a: `<p>Yes. <b>Note names</b> shows the names under the notes of your part: fixed Do (ド レ ミ, or C D E in English) or movable Do (Do is the key note). Tap again to switch or to turn them off. To print a score with the names on every note, use <a href="/notenamer/">Note Namer</a>.</p>` },
  { id: "silent", q: "No sound on my iPhone.", a: `<p>Turn up the volume. The app plays even in silent mode, using the iPhone's media playback; on some older iOS versions it may stay silent, so switch silent mode off. If another app (for example the camera) took the sound, press ▶ again.</p>` },
  { id: "save", q: "Can I send a practice track to my choir?", a: `<p>Yes. <b>Save MP3</b> records exactly what you hear — your part louder, at your tempo, with or without the accompaniment — so you can send it through LINE, e-mail, or a shared folder. <b>Save MIDI</b> saves one track per part, and the MusicXML file opens in MuseScore and other notation apps.</p>` },
  { id: "pitch", q: "Can it check whether I sing in tune?", a: `<p>No; this app plays the parts. To see how close your singing is, try <a href="/karaoketrainer/">Karaoke Trainer</a>.</p>` },
];

const ja = [
  { id: "phone", q: "スマホで使えますか？ iPhone は？", a: `<p>使えます。スマホでの利用をいちばんに考えて作っています。動作を確認しているのは、iPhone の Safari（iOS 27.2 以降）、Android の Chrome、PC の Chrome・Edge（137 以降）です。読み取りエンジンには JavaScript Promise Integration（JSPI）というブラウザの機能が必要で、ないブラウザでは案内を表示します。Firefox（153 以降）、Mac や iPad の Safari（27 以降）にもこの機能はありますが、まだ確かめていません。読み取りには約 2GB のメモリが必要なので、古いスマホでは足りないことがあります。そのときは一度に読み取るページを減らしてください。</p>` },
  { id: "free", q: "無料ですか？ 登録は必要ですか？", a: `<p>無料です。アカウント登録は要りません。アプリの画面に広告（Google AdSense）を表示します。</p>` },
  { id: "upload", q: "楽譜はどこかにアップロードされますか？", a: `<p>されません。写真・画像・PDF はブラウザの中で読み取り、サーバーには送りません。もう一度開けるよう、最近開いた 10 曲（音符の MusicXML と、タイトル・テンポ・自分のパート・ミキサーの設定）をブラウザに保存します。<a href="/partpracticeplayer/ja/privacy/">プライバシーポリシー</a>もご覧ください。</p>` },
  { id: "offline", q: "オフラインでも使えますか？", a: `<p>2 回目からは使えます。初回だけ読み取りエンジン（約 130MB）をダウンロードして保存し、そのあとは接続がなくても（機内モードでも）起動・読み取り・再生ができます。ホーム画面に追加すると、アプリのように開けます。</p>` },
  { id: "time", q: "読み取りにはどのくらい時間がかかりますか？", a: `<p>端末の性能と段の数によって、1 ページ 10〜60 秒ほどです。ピアノ伴奏付きの合唱譜は段が多いので、時間がかかるほうです。読み取りのあいだは画面が消えないようにしています。</p>` },
  { id: "parts", q: "パートはどうやって分けているのですか？", a: `<p>段ごとに 1 つのパートにします。1 段に 2 声部があるとき（ソプラノとアルト、テノールとバス、2 段に書かれた讃美歌など）は上下に分けます。声部が別々に書かれていれば声部で、1 本の符尾の和音なら上の音を上のパート・下の音を下のパートにし、音が 1 つだけのところは両方のパートが歌うものとして両方に入れます。2 段のピアノはまとめて伴奏にします。パート名は楽譜の名前（Soprano、S.、ソプラノ、女声、男声など）から、読めなければ音域から推定します。✎ で変えられます。1 段の 2 声部を分けるところがいちばん間違いやすいので、自分のパートを聴いて確かめ、違う音は「読み取りを直す」の「選んだ音符を移す先…」で移してください。</p>` },
  { id: "divisi", q: "自分のパートが途中で 2 つに分かれます（divisi）。", a: `<p>そのパートの段の中で、ところどころ和音になる（divisi）ときは、両方の音をそのパートに残して鳴らします。1 段を最初から最後まで 2 声部で使っているときは、2 つのパートに分けます。divisi の上の音（または下の音）だけにしたいときは、「読み取りを直す」でもう一方を削除してください。</p>` },
  { id: "what", q: "どんな楽譜を読み取れますか？", a: `<p>印刷された五線譜です。ピアノ伴奏のあり・なしにかかわらず合唱譜、讃美歌、ピアノ曲（右手・左手に分けます）、吹奏楽やアンサンブルの楽譜に対応しています。画像（JPEG・PNG・iPhone の HEIC など）、PDF、MusicXML を開けます。一度に ${MAX_FILES} ファイルまで 1 曲として読み取ります。手書きの楽譜、TAB 譜、コード譜は読み取れません。コード譜なら <a href="/chordtransposer/ja/">Chord Transposer</a> をお使いください。移調楽器（B♭ クラリネットなど）は書かれた音のまま鳴ります。</p>` },
  { id: "wrong", q: "音が違うところがあります。どう直せばいいですか？", a: `<p>「読み取りを直す」に切り替えて、音符をドラッグで正しい高さ・長さにし、足りない音符は追加、余分な音符は削除します。「!」の付いた小節は拍の合計が合わなかった小節なので、先に確かめてください。正面から、明るい場所で、ページ全体が入るようにはっきり撮ると、間違いがかなり減ります。${link("ja", "guide", "使い方ガイド")}もご覧ください。</p>` },
  { id: "tempo", q: "ゆっくり再生できますか？ テンポが違います。", a: `<p>できます。<b>−5</b>、数字の入力、スライダー（${BPM_RANGE[0]}〜${BPM_RANGE[1]}）でテンポを下げてください。再生中でも変えられます。最初は楽譜のテンポで再生します。楽譜のテンポは 1 ページ目の上のメトロノーム記号や速度用語から読み取って、最初の小節の上に書きます。見つからないときは ${DEFAULT_BPM} です。読み違えていたら、好きなテンポに変えてください。</p>` },
  { id: "lyrics", q: "歌詞は表示されますか？", a: `<p>写真からは歌詞を読み取れません。分ける必要のないパートだけの MusicXML を開いたときは、歌詞もそのまま表示します。1 段の 2 声部をパートに分けたときは音符を書き直すので、歌詞・スラー・強弱記号は残りません。</p>` },
  { id: "names", q: "自分のパートにドレミを表示できますか？", a: `<p>できます。「階名」で、自分のパートの音符の下にドレミを表示します。固定ドと移動ド（調の主音をドとする）を切り替えられ、もう一度押すと消えます。すべての音符にドレミを付けて印刷したいときは <a href="/notenamer/ja/">Note Namer</a> をお使いください。</p>` },
  { id: "silent", q: "iPhone で音が出ません。", a: `<p>音量を上げてください。iPhone のメディア再生のしくみを使い、マナーモードでも音が出るようにしていますが、古い iOS では出ないことがあります。そのときはマナーモードを切ってください。カメラなどほかのアプリが音を使ったあとは、もう一度 ▶ を押してください。</p>` },
  { id: "save", q: "練習用の音源を合唱団の仲間に送れますか？", a: `<p>送れます。「MP3（音声）で保存」は、聞こえているとおり（自分のパートを強調・選んだテンポ・伴奏のあり／なし）に MP3 を作るので、LINE やメール、共有フォルダで送れます。「MIDI で保存」はパートごとのトラックで、MusicXML は MuseScore などの楽譜ソフトで開けます。</p>` },
  { id: "pitch", q: "自分の音程が合っているか確かめられますか？", a: `<p>このアプリはパートを鳴らすためのものなので、できません。自分の歌の音程を確かめるには <a href="/karaoketrainer/ja/">Karaoke Trainer</a> をお使いください。</p>` },
];

export default {
  slug: "faq",
  published: "2026-11-29",
  faq: true,
  en: {
    title: "FAQ: Choir Part Practice from a Photo of the Score",
    heading: "Frequently asked questions",
    nav: "FAQ",
    description: "Answers about Part Practice Player: phones and iPhone, offline use, privacy, how the parts are found (two voices on one staff, divisi), fixing wrong notes, slowing down, Do Re Mi on your part, sound in silent mode, and sharing an MP3 with your choir.",
    faq: en,
    body: () => `
<p class="lead">Common questions about practicing your choir part with this app. For the steps, see the ${link("en", "guide", "guide")}.</p>
${dl(en)}
`,
  },
  ja: {
    title: "よくある質問：合唱の楽譜を撮って音取り（パート練習プレイヤー）",
    heading: "よくある質問",
    nav: "よくある質問",
    description: "パート練習プレイヤーのよくある質問。スマホ・iPhone での利用、オフライン、プライバシー、パートの分け方（1 段の 2 声部・divisi）、音の直し方、ゆっくり再生、自分のパートのドレミ、マナーモードでの音、合唱団への MP3 の共有について。",
    faq: ja,
    body: () => `
<p class="lead">このアプリで合唱のパート練習（音取り）をするときの、よくある質問をまとめました。手順は${link("ja", "guide", "使い方ガイド")}をご覧ください。</p>
${dl(ja)}
`,
  },
};
