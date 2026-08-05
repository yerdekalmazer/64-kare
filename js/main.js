/* ============================================================
   64 KARE — tek mekanik: tahtada yalnızca at hamlesiyle gezilir.
   Ziyaret edilen kareye dönüş yok → oyuncu farkında olmadan
   At Turu (Euler, 1759) problemini oynar.
   ============================================================ */

const FILES = 'abcdefgh';
const AT_HAMLELERI = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];

const el = {
  tahta:   document.getElementById('tahta'),
  at:      document.getElementById('at'),
  iz:      document.getElementById('izCizgi'),
  panel:   document.getElementById('panelIc'),
  sayac:   document.getElementById('sayac'),
  ipucu:   document.getElementById('ipucu'),
  ses:     document.getElementById('ses'),
  yeniden: document.getElementById('yeniden'),
  sure:    document.getElementById('sure'),
  sirAc:   document.getElementById('siralamaAc'),
  perde:   document.getElementById('perde'),
  pUst:    document.getElementById('perdeUst'),
  pBaslik: document.getElementById('perdeBaslik'),
  pMetin:  document.getElementById('perdeMetin'),
  pStat:   document.getElementById('perdeStat'),
  kayit:   document.getElementById('kayitAlan'),
  isim:    document.getElementById('isim'),
  sirList: document.getElementById('siralamaList'),
  pYeni:   document.getElementById('perdeYeni'),
  pSerbest:document.getElementById('perdeSerbest'),
  pIndir:  document.getElementById('perdeIndir'),
  pKapat:  document.getElementById('perdeKapat')
};

const DEPO = { sir: 'kare64.siralama', ad: 'kare64.ad' };

let kareler = [];        // DOM referansları, index 0..63
let ziyaret = [];        // sırayla gezilen index'ler
let ziyaretSet = new Set();
let konum = null;        // atın bulunduğu index
let acikOlanlar = [];    // o an gidilebilecek index'ler
let mod = 'opening';     // opening | playing | free
let sesAcik = true;
let t0 = null;           // turun başlangıç anı
let tSon = 0;            // duran saatte geçen süre
let tTimer = null;
let sonKayitId = null;   // sıralamada bu turun satırı

/* ---------------- yardımcılar ---------------- */

const satir = i => Math.floor(i / 8);
const sutun = i => i % 8;
const ad = i => FILES[sutun(i)] + (8 - satir(i));

function atHedefleri(i){
  const r = satir(i), c = sutun(i), out = [];
  for (const [dr, dc] of AT_HAMLELERI){
    const nr = r + dr, nc = c + dc;
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) out.push(nr * 8 + nc);
  }
  return out;
}

/* ---------------- saat ---------------- */

function sureMs(){
  if (t0 === null) return 0;
  return tTimer ? performance.now() - t0 : tSon;
}

function bicimSure(ms){
  const s = Math.floor(ms / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function sureYaz(){
  el.sure.textContent = bicimSure(sureMs());
  el.sure.classList.toggle('tick', tTimer !== null);
}

function sureBaslat(){
  t0 = performance.now(); tSon = 0;
  clearInterval(tTimer);
  tTimer = setInterval(sureYaz, 250);
  sureYaz();
}

function sureDurdur(){
  if (t0 !== null && tTimer) tSon = performance.now() - t0;
  clearInterval(tTimer); tTimer = null;
  sureYaz();
}

function sureSifirla(){
  clearInterval(tTimer); tTimer = null;
  t0 = null; tSon = 0;
  sureYaz();
}

/* ---------------- sıralama (tarayıcıda saklanır) ---------------- */

function skorlariAl(){
  try { const a = JSON.parse(localStorage.getItem(DEPO.sir) || '[]'); return Array.isArray(a) ? a : []; }
  catch(e){ return []; }
}

function skorlariYaz(a){
  a.sort((x, y) => (y.kare - x.kare) || (x.ms - y.ms));
  try { localStorage.setItem(DEPO.sir, JSON.stringify(a.slice(0, 30))); } catch(e){}
}

function skorKaydet(){
  const a = skorlariAl();
  const kayit = {
    id: Date.now(),
    ad: (localStorage.getItem(DEPO.ad) || '').slice(0, 12),
    kare: ziyaret.length,
    ms: Math.round(sureMs()),
    tam: ziyaret.length === 64 && mod !== 'free',
    tarih: new Date().toISOString().slice(0, 10)
  };
  a.push(kayit);
  skorlariYaz(a);
  sonKayitId = kayit.id;
  return kayit;
}

function siralamaCiz(){
  const a = skorlariAl().slice(0, 10);
  if (!a.length){
    el.sirList.innerHTML = '<li class="rank__bos">Henüz kayıtlı tur yok.</li>';
    return;
  }
  el.sirList.innerHTML = a.map((k, n) => `
    <li class="${k.id === sonKayitId ? 'me' : ''} ${k.tam ? 'tam' : ''}">
      <span>${String(n + 1).padStart(2, '0')}</span>
      <span class="rank__ad">${k.ad ? escapeHtml(k.ad) : '—'}</span>
      <span class="rank__gun">${k.tarih || ''}</span>
      <span class="rank__kare">${k.kare}</span>
      <span>${bicimSure(k.ms)}</span>
    </li>`).join('');
}

function escapeHtml(s){
  return s.replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}

function enIyi(){
  const a = skorlariAl();
  return a.length ? a[0] : null;
}

/* ---------------- ses (WebAudio, dosyasız) ---------------- */

let ctx = null;
function sesKur(){
  if (!ctx && sesAcik){
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

/* tahtaya konan taşın kuru tıkırtısı: kısa gürültü + bandpass */
function sesTik(guc = 1){
  if (!ctx || !sesAcik) return;
  const sure = 0.09;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sure), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++){
    d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 7);
  }
  const src = ctx.createBufferSource(); src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 780 + Math.random() * 220; bp.Q.value = 1.1;
  const g = ctx.createGain(); g.gain.value = 0.22 * guc;
  src.connect(bp).connect(g).connect(ctx.destination);
  src.start();
}

/* kapanış: iki notalık sade arpej */
function sesKapanis(notalar = [392, 587.33]){
  if (!ctx || !sesAcik) return;
  notalar.forEach((f, n) => {
    const t = ctx.currentTime + n * 0.16;
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + 0.75);
  });
}

/* ---------------- tahtayı kur ---------------- */

function kur(){
  el.tahta.innerHTML = '';
  kareler = [];
  ziyaret = [];
  ziyaretSet = new Set();
  konum = null;
  acikOlanlar = [];
  mod = 'opening';
  document.body.classList.remove('free');
  document.body.classList.add('opening');
  el.at.classList.remove('on');
  el.iz.setAttribute('points', '');
  el.perde.hidden = true;
  sonKayitId = null;
  sureSifirla();
  sayacYaz();
  ipucuYaz('Herhangi bir kareye tıkla · <span class="key">1</span>–<span class="key">8</span> tuşları olası hamleler · <span class="key">R</span> yeniden');

  for (let i = 0; i < 64; i++){
    const r = satir(i), c = sutun(i);
    const k = document.createElement('button');
    k.className = 'sq ' + ((r + c) % 2 === 0 ? 'sq--l' : 'sq--d');
    k.style.setProperty('--d', r + c);
    k.type = 'button';
    k.dataset.i = i;
    k.setAttribute('aria-label', ad(i) + ' — ' + (KARELER[ad(i)] ? KARELER[ad(i)].t : ''));

    if (c === 0){
      const s = document.createElement('span');
      s.className = 'sq__coord sq__coord--r'; s.textContent = 8 - r;
      k.appendChild(s);
    }
    if (r === 7){
      const s = document.createElement('span');
      s.className = 'sq__coord sq__coord--f'; s.textContent = FILES[c];
      k.appendChild(s);
    }

    const dot = document.createElement('span'); dot.className = 'sq__dot'; k.appendChild(dot);
    const key = document.createElement('span'); key.className = 'sq__key'; k.appendChild(key);
    const no  = document.createElement('span'); no.className  = 'sq__no';  k.appendChild(no);

    k.addEventListener('click', () => tikla(i));
    el.tahta.appendChild(k);
    kareler.push(k);
  }

  panelYaz({
    kare: '—', kategori: 'BAŞLANGIÇ', baslik: 'Bir kare seç.',
    govde: 'Tahtada taş yok, altmış dört bilgi var. Ama hiçbirine yürüyerek gidemezsin: buradaki tek gezinme biçimi at hamlesidir. İlk karen serbest — sonrasını at seçer.',
    not: 'Ziyaret ettiğin kareye bir daha dönemezsin.'
  }, false);
}

/* ---------------- tıklama ---------------- */

function tikla(i){
  sesKur();

  if (mod === 'opening'){ konusla(i); return; }

  if (acikOlanlar.includes(i) || (mod === 'free' && !ziyaretSet.has(i))){
    konusla(i);
    return;
  }

  // ziyaret edilmiş kare: at kıpırdamaz, içerik yeniden okunur
  if (ziyaretSet.has(i)){
    const sira = ziyaret.indexOf(i) + 1;
    const d = KARELER[ad(i)];
    panelYaz({
      kare: ad(i), kategori: d.k, baslik: d.t, govde: d.b,
      not: String(sira).padStart(2, '0') + '. HAMLE' + (d.n !== '—' ? ' · ' + d.n : '') + ' · GEÇİLDİ'
    });
    sesTik(0.45);
  }
}

/* atı bir kareye kondur */
function konusla(i){
  const ilk = mod === 'opening';
  mod = (mod === 'free') ? 'free' : 'playing';
  document.body.classList.remove('opening');
  if (ilk) sureBaslat();   // saat ilk kareyle başlar

  konum = i;
  ziyaret.push(i);
  ziyaretSet.add(i);

  const k = kareler[i];
  k.classList.add('is-used');
  k.querySelector('.sq__no').textContent = ziyaret.length;

  atiTasi(i, !ilk);
  iziCiz();
  sayacYaz();

  const d = KARELER[ad(i)];
  panelYaz({ kare: ad(i), kategori: d.k, baslik: d.t, govde: d.b, not: null });

  hedefleriGuncelle();
  panelNotGuncelle(d);

  setTimeout(() => sesTik(ilk ? 0.7 : 1), ilk ? 0 : 210);

  if (ziyaret.length === 64){
    setTimeout(() => perdeAc('tam'), 700);
  } else if (mod === 'playing' && acikOlanlar.length === 0){
    setTimeout(() => perdeAc('sikisti'), 620);
  }
}

function atiTasi(i, hopla){
  el.at.classList.add('on');
  el.at.style.transform = `translate(${sutun(i) * 100}%, ${satir(i) * 100}%)`;
  if (hopla){
    el.at.classList.remove('hop');
    void el.at.offsetWidth;
    el.at.classList.add('hop');
  }
}

function iziCiz(){
  el.iz.setAttribute('points',
    ziyaret.map(i => (sutun(i) + 0.5) + ',' + (satir(i) + 0.5)).join(' '));
}

function hedefleriGuncelle(){
  kareler.forEach(k => {
    k.classList.remove('is-open', 'is-now');
    k.querySelector('.sq__key').textContent = '';
  });
  kareler[konum].classList.add('is-now');

  acikOlanlar = (mod === 'free')
    ? []
    : atHedefleri(konum).filter(j => !ziyaretSet.has(j)).sort((a, b) => a - b);

  acikOlanlar.forEach((j, n) => {
    kareler[j].classList.add('is-open');
    kareler[j].querySelector('.sq__key').textContent = n + 1;
  });
}

/* ---------------- panel ---------------- */

function panelYaz({ kare, kategori, baslik, govde, not }, animasyon = true){
  el.panel.innerHTML = `
    <p class="panel__eyebrow"><span class="sq">${kare}</span><span class="cat">${kategori}</span></p>
    <h2 class="panel__title">${baslik}</h2>
    <p class="panel__body">${govde}</p>
    ${not ? `<p class="panel__note">${not}</p>` : ''}`;
  if (animasyon){
    el.panel.classList.remove('swap');
    void el.panel.offsetWidth;
    el.panel.classList.add('swap');
  }
}

function panelNotGuncelle(d){
  const n = acikOlanlar.length;
  const sol = mod === 'free'
    ? 'SERBEST GEZİNTİ'
    : (n === 0 ? 'ÇIKIŞ YOK' : n + ' KARE GÖRÜNÜYOR');
  const not = document.createElement('p');
  not.className = 'panel__note';
  not.innerHTML = String(ziyaret.length).padStart(2, '0') + '. HAMLE · ' + ad(konum).toUpperCase()
                + (d.n !== '—' ? ' · ' + d.n : '') + ' — ' + sol;
  el.panel.appendChild(not);
}

function sayacYaz(){
  el.sayac.innerHTML = String(ziyaret.length).padStart(2, '0') + '<span>/64</span>'
    + (mod === 'free' ? '<span> · SERBEST</span>' : '');
}

function ipucuYaz(html){ el.ipucu.innerHTML = html; }

/* ---------------- perde ---------------- */

/* sonuç perdesi: saati durdurur, turu sıralamaya yazar */
function perdeAc(tip){
  sureDurdur();
  // serbest gezinti turu sıralamaya girmez: at kuralı bırakılmıştır
  const gecerli = mod !== 'free';
  const oncekiEnIyi = enIyi();
  const kayit = gecerli
    ? skorKaydet()
    : { kare: ziyaret.length, ms: Math.round(sureMs()), tam: false, ad: '' };
  const zirve = enIyi();
  const rekorMu = gecerli && zirve && zirve.id === kayit.id && oncekiEnIyi !== null;

  statYaz(kayit);
  el.kayit.hidden = !gecerli;
  el.isim.value = kayit.ad;
  siralamaCiz();
  el.pKapat.hidden = true;
  el.pYeni.hidden = false;

  if (tip === 'tam'){
    const temiz = mod !== 'free';
    el.pUst.textContent = temiz ? 'AT TURU · TAMAMLANDI' : 'TAHTA · TAMAMLANDI';
    el.pBaslik.textContent = 'Altmış dördü de gördün.';
    el.pMetin.innerHTML = temiz
      ? 'Attığın her adım kurala uygundu ve hiçbir kareye iki kez basmadın. '
        + 'Euler bu problemi 1759’da resmen ele aldı; tahtada trilyonlarca farklı tur var, sen birini çizdin.'
      : 'Altmış dört karenin hepsini okudun — ama yolun bir yerinde at kuralını bıraktın. '
        + 'Gerçek At Turu, tahtayı tek bir kesintisiz sıçrama zinciriyle bitirmektir. Bir daha?';
    el.pSerbest.hidden = true;
    sesKapanis([392, 587.33, 784]);
  } else {
    el.pUst.textContent = rekorMu ? 'ZUGZWANG · YENİ REKOR' : 'ZUGZWANG';
    el.pBaslik.textContent = 'Yolun tıkandı.';
    el.pMetin.innerHTML = 'Atın gidebileceği el değmemiş kare kalmadı. '
      + (rekorMu
          ? 'Ama bu tur şimdiye kadarki en iyin — sıralamanın başına geçti.'
          : (oncekiEnIyi
              ? `En iyi turun hâlâ <strong>${oncekiEnIyi.kare}</strong> kare, ${bicimSure(oncekiEnIyi.ms)}.`
              : 'İlk turun sıralamaya yazıldı.'));
    el.pSerbest.hidden = false;
    sesKapanis([196, 155.56]);
  }
  el.pIndir.hidden = false;
  el.perde.hidden = false;
  el.pYeni.focus();
}

/* istatistik şeridi */
function statYaz(k){
  const sn = k.ms / 1000;
  const basi = k.kare > 1 ? (sn / k.kare) : 0;
  el.pStat.innerHTML = `
    <div><dt>KARE</dt><dd class="${k.tam ? 'hot' : ''}">${k.kare}<span style="color:var(--muted)">/64</span></dd></div>
    <div><dt>SÜRE</dt><dd>${bicimSure(k.ms)}</dd></div>
    <div><dt>KARE BAŞINA</dt><dd>${basi ? basi.toFixed(1) + '<span style="color:var(--muted)">sn</span>' : '—'}</dd></div>`;
  el.pStat.hidden = false;
}

/* yalnız sıralama görünümü (oyunu bozmaz) */
function siralamaAc(){
  const z = enIyi();
  el.pUst.textContent = 'KAYITLAR';
  el.pBaslik.textContent = 'Sıralama';
  el.pMetin.innerHTML = z
    ? 'Önce gezilen kare sayısı, eşitlikte kısa süre kazanır. Kayıtlar bu tarayıcıda tutulur.'
    : 'Henüz tamamlanmış tur yok. Bir tur bitirdiğinde buraya yazılır.';
  el.pStat.hidden = true;
  el.kayit.hidden = true;
  el.pSerbest.hidden = true;
  el.pIndir.hidden = true;
  el.pYeni.hidden = true;
  el.pKapat.hidden = false;
  siralamaCiz();
  el.perde.hidden = false;
  el.pKapat.focus();
}

function perdeKapat(){
  el.perde.hidden = true;
  el.pYeni.hidden = false;
}

/* ---------------- izi indir ---------------- */

function izIndir(){
  const S = 1200, C = S / 8, ALT = 132;
  const cv = document.createElement('canvas');
  cv.width = S; cv.height = S + ALT;
  const g = cv.getContext('2d');

  g.fillStyle = '#0c0c0c'; g.fillRect(0, 0, cv.width, cv.height);

  for (let i = 0; i < 64; i++){
    const r = satir(i), c = sutun(i);
    const acik = (r + c) % 2 === 0;
    const gez = ziyaretSet.has(i);
    g.fillStyle = acik ? (gez ? '#b9b5ab' : '#dedad0') : (gez ? '#262622' : '#1c1c1a');
    g.fillRect(c * C, r * C, C, C);
  }

  // iz
  if (ziyaret.length > 1){
    g.beginPath();
    ziyaret.forEach((i, n) => {
      const x = (sutun(i) + 0.5) * C, y = (satir(i) + 0.5) * C;
      n === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    });
    g.strokeStyle = 'rgba(255,68,37,.78)';
    g.lineWidth = 3.5; g.lineJoin = 'round'; g.lineCap = 'round';
    g.stroke();
  }

  // sıra numaraları
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 30px "JetBrains Mono", monospace';
  ziyaret.forEach((i, n) => {
    const r = satir(i), c = sutun(i);
    g.fillStyle = ((r + c) % 2 === 0) ? 'rgba(20,20,18,.55)' : 'rgba(233,229,220,.5)';
    g.fillText(String(n + 1), (c + 0.5) * C, (r + 0.5) * C);
  });

  // son konum
  if (konum !== null){
    g.strokeStyle = '#ff4425'; g.lineWidth = 5;
    g.strokeRect(sutun(konum) * C + 2.5, satir(konum) * C + 2.5, C - 5, C - 5);
  }

  // künye
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#e9e5dc';
  g.font = '800 34px Archivo, Helvetica, Arial, sans-serif';
  g.fillText('64 KARE', 40, S + 62);
  g.fillStyle = '#7b776e';
  g.font = '400 22px "JetBrains Mono", monospace';
  g.fillText('at turu · ' + ziyaret.length + '/64 kare', 40, S + 98);
  g.textAlign = 'right';
  g.fillStyle = '#ff4425';
  g.font = '700 22px "JetBrains Mono", monospace';
  g.fillText(ziyaret.map(i => ad(i)).slice(-6).join(' → '), S - 40, S + 98);

  const a = document.createElement('a');
  a.download = '64-kare-at-turu-' + ziyaret.length + '.png';
  a.href = cv.toDataURL('image/png');
  a.click();
}

/* ---------------- olaylar ---------------- */

el.yeniden.addEventListener('click', kur);

el.ses.addEventListener('click', () => {
  sesAcik = !sesAcik;
  el.ses.setAttribute('aria-pressed', String(sesAcik));
  if (sesAcik){ sesKur(); sesTik(0.5); }
});

el.pYeni.addEventListener('click', kur);
el.pIndir.addEventListener('click', izIndir);
el.pKapat.addEventListener('click', perdeKapat);
el.sirAc.addEventListener('click', siralamaAc);

/* isim yazıldıkça bu turun sıralama satırı güncellenir */
el.isim.addEventListener('input', () => {
  const ad = el.isim.value.trim().slice(0, 12);
  try { localStorage.setItem(DEPO.ad, ad); } catch(e){}
  const a = skorlariAl();
  const k = a.find(x => x.id === sonKayitId);
  if (k){ k.ad = ad; skorlariYaz(a); siralamaCiz(); }
});
el.pSerbest.addEventListener('click', () => {
  mod = 'free';
  document.body.classList.add('free');
  perdeKapat();
  hedefleriGuncelle();
  sayacYaz();
  ipucuYaz('Serbest gezinti · at kuralı kapalı · <span class="key">R</span> yeniden başlat');
});

document.addEventListener('keydown', e => {
  // isim yazarken kısayollar devre dışı (yoksa "r" turu sıfırlar)
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
  if (e.key === 'Escape' && !el.perde.hidden){ perdeKapat(); return; }
  if (e.key === 'r' || e.key === 'R'){ kur(); return; }
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= 8 && acikOlanlar[n - 1] !== undefined){
    sesKur();
    tikla(acikOlanlar[n - 1]);
  }
});

/* ilk kurulum */
kur();
