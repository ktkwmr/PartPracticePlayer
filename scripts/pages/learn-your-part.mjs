// How to learn a choir part (音取り), step by step, with the app's features.
import { link } from "./parts.mjs";

export default {
  slug: "learn-your-part",
  modified: "2026-12-05",
  published: "2026-11-29",
  en: {
    title: "How to Learn Your Choir Part Fast (Even If You Can't Read Music)",
    heading: "How to learn your choir part — even if you can't read music well",
    nav: "How to learn your choir part",
    description: "A practical way to learn your part in a choir: listen with your part louder, sing it alone, then hold it against the other parts. Practice tracks from a photo of the score, slowing down, looping hard measures, a minus-one check, and note names written on the score.",
    body: () => `
<p class="lead">Most choir singers learn their part by ear: they hear it, sing it back, and repeat. The hard part is getting a recording of <em>your</em> part — choirs rarely have one. This page describes a simple routine that works for any voice, using practice tracks you can make from a photo of the score.</p>

<nav class="toc" aria-label="Contents"><b>Contents</b><ol>
  <li><a href="#track">Make a practice track</a></li>
  <li><a href="#listen">Step 1: listen with your part louder</a></li>
  <li><a href="#alone">Step 2: sing it alone, slowly</a></li>
  <li><a href="#hard">Step 3: loop the hard measures</a></li>
  <li><a href="#minus">Step 4: hold your part against the others</a></li>
  <li><a href="#names">Note names: a map for the eyes</a></li>
  <li><a href="#tips">Tips that save time</a></li>
</ol></nav>

<h2 id="track">Make a practice track</h2>
<p>Photograph each page of your score with ${link("en", "guide", "Part Practice Player")} and choose your part. The app plays your part louder than the others, and you can change that at any moment. If the conductor gave you a MusicXML file, open it instead: it is exact. Listen once through and compare with the page; when a note sounds wrong, fix it before you learn it — unlearning a wrong note takes longer than learning the right one.</p>

<h2 id="listen">Step 1: listen with your part louder</h2>
<p>Choose <b>Mine louder</b> and listen to the whole piece two or three times while following the score. You do not need to sing yet. Notice where your part goes up and down, where it holds a long note, and where it is silent. Your part in color helps you keep your place.</p>

<h2 id="alone">Step 2: sing it alone, slowly</h2>
<p>Switch to <b>Mine only</b> and lower the tempo with <b>−5</b> to about two thirds of the score's tempo (the ♩ = above the first measure). Sing along softly on “loo” or “la” first, then with the words. The sung parts play with a held, voice-like sound, which is easier to match than a piano note that fades (change it in the <b>Mixer</b> if you prefer the organ or the flute). Turn on the <b>Count-in</b> so you hear one measure of clicks before you start.</p>

<h2 id="hard">Step 3: loop the hard measures</h2>
<p>Every part has a few measures that do not stick: a leap, a chromatic note, an entry after a long rest. Tap <b>Loop</b>, then the first and last measure of the passage, and repeat it until you can sing it without the track. Start slow, then raise the tempo with <b>+5</b> step by step until you reach the score's tempo.</p>

<h2 id="minus">Step 4: hold your part against the others</h2>
<p>Knowing your part alone is not enough; in the choir the other voices pull you away from it. Choose <b>All but mine</b>: everything plays except your part, and you sing it. If you drift, go back to <b>Mine louder</b> for that passage. When you can hold the whole piece in <b>All but mine</b>, you are ready for rehearsal. Turning the <b>Accompaniment</b> off is a good last test, because then only the other voices support you.</p>

<h2 id="names">Note names: a map for the eyes</h2>
<p>If reading music is hard, write the note names on your score. <a href="/notenamer/">Note Namer</a>, another app on this site, reads a photo of the score and writes a name under every note, so you can print it and bring it to rehearsal. Fixed Do (C D E / ド レ ミ) names the pitch itself, the way a piano keyboard does. Movable Do names the note by its place in the key (Do is the key note), which many choirs use because it shows the shape of the melody. Choose the one your choir uses.</p>

<h2 id="tips">Tips that save time</h2>
<ul>
  <li><b>Short and often beats long and rare.</b> Ten minutes a day sticks better than one hour on Sunday.</li>
  <li><b>Record yourself</b> singing against <b>All but mine</b> and listen back; it shows where you drift.</li>
  <li><b>Share a track</b>: <b>Save MP3</b> records what you hear (your part louder, at your tempo), so you can send it to the others in your section.</li>
  <li><b>Check your pitch</b>: once you know the notes, <a href="/karaoketrainer/">Karaoke Trainer</a> shows how close your singing is.</li>
</ul>
`,
  },
  ja: {
    title: "合唱の音取りのやり方：楽譜が苦手でも自分のパートを覚えるコツ",
    heading: "合唱の音取りのやり方（楽譜が苦手でも大丈夫）",
    nav: "合唱の音取りのやり方",
    description: "合唱で自分のパートを覚える音取りの手順。自分のパートを大きくした音源を聴く、ゆっくり一人で歌う、難しい小節をくり返す、ほかのパートの中で保つ（マイナスワン）。楽譜の写真から音取り音源を作る方法や、楽譜にドレミを書いて目印にする方法も。",
    body: () => `
<p class="lead">合唱で自分のパートを覚えるとき、多くの人は耳で覚えます。聴いて、まねして、くり返す。いちばん困るのは「自分のパートの音源」がないことです。このページでは、楽譜の写真から作れる音取り音源を使って、どのパートでも使える練習の進め方を紹介します。</p>

<nav class="toc" aria-label="目次"><b>目次</b><ol>
  <li><a href="#track">音取り音源を作る</a></li>
  <li><a href="#listen">ステップ 1：自分のパートを大きくして聴く</a></li>
  <li><a href="#alone">ステップ 2：ゆっくり一人で歌う</a></li>
  <li><a href="#hard">ステップ 3：難しい小節をくり返す</a></li>
  <li><a href="#minus">ステップ 4：ほかのパートの中で保つ</a></li>
  <li><a href="#names">ドレミ（階名）を目印にする</a></li>
  <li><a href="#tips">時間を節約するコツ</a></li>
</ol></nav>

<h2 id="track">音取り音源を作る</h2>
<p>${link("ja", "guide", "パート練習プレイヤー")}で楽譜の各ページを撮り、自分のパートを選びます。自分のパートが大きく、ほかのパートが小さく鳴ります（いつでも切り替えられます）。指揮者から MusicXML をもらっていれば、そちらを開くと正確です。まず一度通して聴き、楽譜と見比べてください。違う音があれば、覚える前に直しておきましょう。間違えて覚えた音を直すのは、正しく覚えるより時間がかかります。</p>

<h2 id="listen">ステップ 1：自分のパートを大きくして聴く</h2>
<p>「自分を強調」にして、楽譜を目で追いながら 2〜3 回通して聴きます。まだ歌わなくてかまいません。自分のパートがどこで上がり、どこで下がり、どこで伸ばし、どこで休むのかをつかみます。楽譜の自分のパートに色が付くので、いまどこを歌っているかを見失いにくくなります。</p>

<h2 id="alone">ステップ 2：ゆっくり一人で歌う</h2>
<p>「自分のみ」にして、<b>−5</b> でテンポを楽譜のテンポ（最初の小節の上の ♩ = の数字）の 3 分の 2 くらいまで落とします。最初は「ルー」や「ラー」で小さく一緒に歌い、慣れたら歌詞で歌います。歌のパートは、すぐ消えていくピアノの音ではなく、音の伸びる「やわらかい声」で鳴るので、音の高さを合わせやすくなっています（「ミキサー」でオルガンやフルートにも変えられます）。「カウントイン」をオンにすると、歌い出す前に 1 小節ぶんのクリックが入ります。</p>

<h2 id="hard">ステップ 3：難しい小節をくり返す</h2>
<p>どのパートにも、なかなか覚えられない小節があります。音が跳ぶところ、♯や♭の付いた音、長い休みのあとの入りなどです。「ループ」を押して、その部分の最初と最後の小節をタップし、音源なしで歌えるまでくり返します。最初はゆっくり、できたら <b>+5</b> で少しずつ速くして、楽譜のテンポまで戻します。</p>

<h2 id="minus">ステップ 4：ほかのパートの中で保つ</h2>
<p>一人で歌えても、合唱ではほかのパートにつられてしまいがちです。「自分以外」にすると、自分のパート以外がすべて鳴るので、そこに自分のパートを歌って重ねます（マイナスワン）。つられたところは「自分を強調」に戻して確かめます。「自分以外」で最後まで歌えれば、練習の準備は完了です。仕上げに「伴奏」をオフにすると、ほかの声だけが支えになるので、よい確認になります。</p>

<h2 id="names">ドレミ（階名）を目印にする</h2>
<p>楽譜を読むのが苦手なら、楽譜にドレミを書いておきます。同じサイトの別アプリ <a href="/notenamer/ja/">Note Namer</a> なら、楽譜の写真からすべての音符の下にドレミを書けるので、印刷して練習に持っていけます。固定ドはピアノの鍵盤と同じで、ハ長調のドがいつもドです。移動ドは調の主音をドとする読み方で、メロディーの形がわかりやすいため、合唱でよく使われます。合唱団で使っている読み方に合わせてください。</p>

<h2 id="tips">時間を節約するコツ</h2>
<ul>
  <li><b>短く、毎日。</b>日曜に 1 時間より、毎日 10 分のほうが身につきます。</li>
  <li><b>自分の声を録音する。</b>「自分以外」に合わせて歌った声を録音して聴き返すと、つられているところがわかります。</li>
  <li><b>音源を共有する。</b>「MP3（音声）で保存」は聞こえているとおり（自分のパートを強調・選んだテンポ）に保存するので、同じパートの仲間に LINE で送れます。</li>
  <li><b>音程を確かめる。</b>音を覚えたら、<a href="/karaoketrainer/ja/">Karaoke Trainer</a> で自分の歌の音程がどのくらい合っているかを確かめられます。</li>
</ul>
`,
  },
};
