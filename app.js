'use strict';
// 하윤 보카 — 능률VOCA 어원편 고등(2025 개정) 표제어 암기
// 기록은 이 기기의 localStorage에만 저장된다.

const DAYS = window.VOCA;                       // [{d,t,p,w:[[word,meanings[],example,exampleKo],...]}]
const KEY = 'hayun-voca-v1';
const INTERVALS = [0, 1, 3, 7, 14, 30, 60];      // 단계별 다음 복습까지의 날 수 (단계 6 = 외움)
const MASTER = 6;
const NEW_LIMIT_HINT = 1;                        // 하루 새 Day 권장 개수

// ---------- 날짜 ----------
function todayNum(d = new Date()) { return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
function numToStr(n) { const d = new Date(n * 864e5); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; }

// ---------- 상태 ----------
function blank() { return { v: 1, w: {}, learned: [], log: {}, settings: { spell: true } }; }
let S = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) { s.settings = Object.assign({ spell: true }, s.settings); return s; } } catch (e) {}
  return blank();
}
function save() { localStorage.setItem(KEY, JSON.stringify(S)); }
function logToday(kind, n = 1) {
  const t = todayNum(); const L = S.log[t] || (S.log[t] = { rev: 0, neu: 0, ok: 0, no: 0 });
  L[kind] = (L[kind] || 0) + n;
}

const id = (d, i) => `${d}:${i}`;
function card(cid) { const [d, i] = cid.split(':').map(Number); const w = DAYS[d - 1].w[i]; const f = forms(w[0]); return { cid, day: d, raw: w[0], en: f[0], disp: showEn(w[0]), alts: f.map(x => x.toLowerCase()), mean: w[1], ex: w[2], exKo: w[3] }; }
function dueList() {
  const t = todayNum();
  return Object.entries(S.w).filter(([, r]) => r.due <= t).sort((a, b) => a[1].due - b[1].due || a[1].b - b[1].b).map(([k]) => k);
}
function nextDay() { for (const D of DAYS) if (!S.learned.includes(D.d)) return D.d; return null; }
function dayStats(d) {
  const D = DAYS[d - 1]; let seen = 0, mastered = 0;
  D.w.forEach((_, i) => { const r = S.w[id(d, i)]; if (r) { seen++; if (r.b >= MASTER) mastered++; } });
  return { total: D.w.length, seen, mastered };
}
function totals() {
  const all = Object.values(S.w); return { seen: all.length, mastered: all.filter(r => r.b >= MASTER).length };
}
function streak() {
  let t = todayNum(), n = 0;
  if (!S.log[t]) t--;                         // 오늘 아직 안 했으면 어제부터 센다
  while (S.log[t]) { n++; t--; }
  return n;
}

// ---------- 발음 ----------
let voice = null;
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter(v => /^en[-_]US/i.test(v.lang));
  voice = vs.find(v => /Samantha|Ava|Allison|Google US/i.test(v.name)) || vs[0] || null;
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function speak(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.9; if (voice) u.voice = voice;
  speechSynthesis.speak(u);
}

// ---------- 화면 공통 ----------
const $app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function setNav(name) {
  document.getElementById('nav').style.display = name ? '' : 'none';
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.go === name));
}
document.querySelectorAll('#nav button').forEach(b => b.onclick = () => go(b.dataset.go));
function go(name, arg) { window.scrollTo(0, 0); ({ home, days, stats, day: showDay })[name](arg); }

// 'dialogue(dialog)'처럼 괄호 안은 다른 철자: 둘 다 정답
function forms(en) { const m = en.match(/^(.+?)\((.+)\)$/); return m ? [m[1].trim(), m[2].trim()] : [en]; }
function showEn(en) { const f = forms(en); return f.length > 1 ? `${f[0]} (${f[1]})` : en; }
function stemRegex(en) {
  // 예문 속 단어(변화형 포함)를 찾는 정규식: 끝의 e/y를 떼고 뒤에 글자가 붙는 것을 허용
  const stems = forms(en).map(f => {
    const base = f.toLowerCase().replace(/[^a-z\- ]/g, '');
    return (base.length > 4 ? base.replace(/e$/, '') : base).replace(/(.{3})y$/, '$1').replace(/-/g, '\\-');
  }).filter(Boolean);
  return stems.length ? new RegExp(`\\b(?:${stems.join('|')})[a-z]*`, 'i') : null;
}
function bestMatch(ex, en) {
  // 여러 개가 걸리면 표제어와 길이가 가장 비슷한 것 (progressive보다 progress)
  const re = stemRegex(en); if (!re) return null;
  const g = new RegExp(re.source, 'gi'); let best = null, m;
  while ((m = g.exec(ex))) if (!best || Math.abs(m[0].length - forms(en)[0].length) < Math.abs(best[0].length - forms(en)[0].length)) best = m;
  return best;
}
function wrapMatch(ex, en, f) {
  const m = bestMatch(ex, en); if (!m) return null;
  return esc(ex.slice(0, m.index)) + f(m[0]) + esc(ex.slice(m.index + m[0].length));
}
function markWord(ex, en) { return wrapMatch(ex, en, w => `<mark>${esc(w)}</mark>`) || esc(ex); }
function blankWord(ex, en) { return wrapMatch(ex, en, () => '_____'); }
function meaningsHtml(m) { return m.map(x => `<div>${esc(x)}</div>`).join(''); }

// ---------- 오늘 ----------
function home() {
  setNav('home');
  const due = dueList(), nd = nextDay(), t = totals(), L = S.log[todayNum()] || {};
  const newToday = S.learned.filter(d => S.learnedOn && S.learnedOn[d] === todayNum()).length;
  const D = nd && DAYS[nd - 1];
  $app.innerHTML = `
    <h1>하윤이 오늘의 단어</h1>
    <div class="sub">능률VOCA 어원편 고등 · 표제어 ${DAYS.reduce((n, d) => n + d.w.length, 0)}개</div>
    <div class="stats" style="margin-top:14px">
      <div class="stat"><b>${streak()}</b><span>연속 학습일</span></div>
      <div class="stat"><b>${t.seen}</b><span>배운 단어</span></div>
      <div class="stat"><b>${t.mastered}</b><span>외운 단어</span></div>
    </div>
    <h2>① 복습</h2>
    <div class="card">
      <div class="todo"><div class="num">${due.length}</div>
        <div class="grow">${due.length ? '오늘 다시 떠올려 볼 단어' : (L.rev ? '<span class="done-mark">오늘 복습 끝 ✓</span>' : '오늘 복습할 단어가 없어요')}
        <div class="small">맞히면 다음 복습이 1→3→7→14→30일 뒤로 늘어나요</div></div></div>
      ${due.length ? `<button class="btn" style="margin-top:12px" id="goRev">복습 시작</button>` : ''}
    </div>
    <h2>② 새 단어</h2>
    <div class="card">
      ${D ? `<div class="row"><div class="daynum">Day ${String(nd).padStart(2, '0')}</div><span class="tag">${D.p}</span><div class="grow"></div><span class="sub">${D.w.length}개</span></div>
        <div style="margin-top:6px;font-weight:600">${esc(D.t)}</div>
        ${newToday >= NEW_LIMIT_HINT ? `<div class="small" style="margin-top:8px">오늘 새 Day를 이미 했어요. 더 해도 되지만, 내일 복습이 늘어나요.</div>` : ''}
        <button class="btn ${due.length ? 'ghost' : ''}" style="margin-top:12px" id="goNew">Day ${nd} 외우기</button>`
        : `<div class="center"><div class="big-emoji">🎉</div>60일치를 모두 배웠어요. 이제 복습만 하면 돼요.</div>`}
    </div>
    ${due.length && D ? `<div class="small center">복습을 먼저 하고 새 단어를 하면 더 잘 남아요</div>` : ''}`;
  const r = document.getElementById('goRev'); if (r) r.onclick = () => startReview();
  const n = document.getElementById('goNew'); if (n) n.onclick = () => startLearn(nd);
}

// ---------- Day 목록 ----------
function days() {
  setNav('days');
  const parts = ['접두사', '어근', '접미사'];
  $app.innerHTML = `<h1>Day 목록</h1><div class="sub">Day를 누르면 단어를 보고, 외우기를 시작할 수 있어요</div>` +
    parts.map(p => `<h2>${p}</h2><div class="card daylist">` + DAYS.filter(D => D.p === p).map(D => {
      const s = dayStats(D.d); const learned = S.learned.includes(D.d);
      const tag = s.mastered === s.total ? '<span class="tag g">다 외움</span>' : learned ? `<span class="tag">${s.mastered}/${s.total}</span>` : '';
      return `<div class="day" data-d="${D.d}"><div class="daynum">Day ${String(D.d).padStart(2, '0')}</div>
        <div class="grow" style="min-width:0"><div class="daytitle">${esc(D.t)}</div>
        ${learned ? `<div class="bar" style="margin-top:6px"><i class="m" style="width:${100 * s.mastered / s.total}%"></i></div>` : ''}</div>${tag}</div>`;
    }).join('') + '</div>').join('');
  $app.querySelectorAll('.day').forEach(el => el.onclick = () => go('day', +el.dataset.d));
}

function showDay(d) {
  setNav('days');
  const D = DAYS[d - 1], learned = S.learned.includes(d), t = todayNum();
  $app.innerHTML = `<div class="top"><button class="back" id="bk">‹ Day 목록</button></div>
    <h1>Day ${String(d).padStart(2, '0')} <span class="tag">${D.p}</span></h1>
    <div class="sub">${esc(D.t)} · ${D.w.length}개</div>
    <button class="btn" style="margin-top:14px" id="learn">${learned ? '이 Day 다시 외우기' : '이 Day 외우기'}</button>
    <div class="card wl">${D.w.map((w, i) => {
      const r = S.w[id(d, i)];
      const st = !r ? '' : r.b >= MASTER ? '<span class="tag g">외움</span>' : r.wrong >= 2 ? `<span class="tag r">틀림 ${r.wrong}</span>` : `<span class="tag">${r.due <= t ? '오늘 복습' : numToStr(r.due) + ' 복습'}</span>`;
      return `<div class="w"><div class="row"><div class="en grow">${esc(showEn(w[0]))}</div>${st}<button class="speak" data-s="${esc(forms(w[0])[0])}" aria-label="발음">🔊</button></div>
        <div class="ko">${w[1].map(esc).join('<br>')}</div></div>`;
    }).join('')}</div>`;
  document.getElementById('bk').onclick = () => go('days');
  document.getElementById('learn').onclick = () => startLearn(d);
  $app.querySelectorAll('.speak').forEach(b => b.onclick = e => { e.stopPropagation(); speak(b.dataset.s); });
}

// ---------- 기록·설정 ----------
function stats() {
  setNav('stats');
  const t = totals(), total = DAYS.reduce((n, d) => n + d.w.length, 0);
  const tn = todayNum(); const week = [];
  for (let k = 6; k >= 0; k--) { const L = S.log[tn - k] || {}; week.push({ n: tn - k, c: (L.rev || 0) + (L.neu || 0) }); }
  const maxc = Math.max(1, ...week.map(x => x.c));
  const hard = Object.entries(S.w).filter(([, r]) => r.wrong > 0).sort((a, b) => b[1].wrong - a[1].wrong).slice(0, 20);
  $app.innerHTML = `<h1>기록</h1>
    <div class="card"><div class="row"><div class="grow">전체 진도</div><b>${t.mastered} / ${total}</b></div>
      <div class="bar" style="margin-top:8px"><i class="m" style="width:${100 * t.mastered / total}%"></i></div>
      <div class="small" style="margin-top:6px">외운 단어 = 30일 뒤 복습까지 맞힌 단어 · 배운 단어 ${t.seen}개</div></div>
    <h2>최근 7일</h2>
    <div class="card"><div class="row" style="align-items:flex-end;height:110px;gap:6px">${week.map(x => `
      <div class="grow center"><div class="small">${x.c || ''}</div><div style="height:${70 * x.c / maxc}px;min-height:${x.c ? 4 : 0}px;background:var(--accent);border-radius:6px 6px 0 0"></div>
      <div class="small">${numToStr(x.n)}</div></div>`).join('')}</div>
      <div class="small" style="margin-top:6px">하루에 본 카드 수 (복습 + 새 단어)</div></div>
    <h2>자주 틀리는 단어</h2>
    <div class="card wl">${hard.length ? hard.map(([k, r]) => { const c = card(k); return `<div class="w"><div class="row"><div class="en grow">${esc(c.disp)}</div><span class="tag r">${r.wrong}번</span><span class="tag">Day ${c.day}</span></div><div class="ko">${c.mean.map(esc).join(' / ')}</div></div>`; }).join('') : '<div class="small">아직 없어요</div>'}</div>
    ${hard.length ? `<button class="btn ghost" id="drill">자주 틀리는 단어만 연습</button>` : ''}
    <h2>설정</h2>
    <div class="card">
      <label class="toggle"><span>철자 쓰기 포함<div class="small">3단계(7일 복습) 이상인 단어는 뜻을 보고 영어로 써요</div></span><input type="checkbox" id="spell" ${S.settings.spell ? 'checked' : ''}></label>
    </div>
    <h2>기록 백업</h2>
    <div class="card">
      <div class="small">학습 기록은 이 아이폰 안에만 저장돼요. 휴대폰을 바꾸기 전이나 가끔 백업 파일을 저장해 두세요.</div>
      <div class="answer-row"><button class="btn ghost" id="exp">백업 저장</button><button class="btn ghost" id="imp">백업 불러오기</button></div>
      <input type="file" id="file" accept="application/json,.json" style="display:none">
    </div>
    <div class="small center" style="margin-top:20px">단어 자료: 능률VOCA 어원편 고등(2025 개정) 표제어 · 가족 학습용</div>`;
  document.getElementById('spell').onchange = e => { S.settings.spell = e.target.checked; save(); };
  const dr = document.getElementById('drill'); if (dr) dr.onclick = () => runSession(hard.map(([k]) => ({ cid: k, mode: 'recall' })), { kind: 'drill', title: '자주 틀리는 단어' });
  document.getElementById('exp').onclick = exportData;
  document.getElementById('imp').onclick = () => document.getElementById('file').click();
  document.getElementById('file').onchange = importData;
}
async function exportData() {
  const name = `hayun-voca-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
}
function importData(e) {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(txt => {
    const s = JSON.parse(txt);
    if (!s || s.v !== 1 || typeof s.w !== 'object') throw new Error('형식');
    if (!confirm(`백업을 불러오면 지금 기록이 바뀌어요.\n(백업: 배운 단어 ${Object.keys(s.w).length}개)\n불러올까요?`)) return;
    S = s; S.settings = Object.assign({ spell: true }, S.settings); save(); go('home');
  }).catch(() => alert('백업 파일을 읽지 못했어요.'));
}

// ---------- 외우기·복습 세션 ----------
function startLearn(d) {
  const D = DAYS[d - 1];
  const items = D.w.map((_, i) => id(d, i));
  // 1단계: 카드를 한 장씩 보며 익히기 → 2단계: 영어만 보고 뜻 떠올리기 (모두 맞힐 때까지)
  runIntro(d, items, () => runSession(shuffle(items).map(cid => ({ cid, mode: 'recall' })), { kind: 'learn', day: d, title: `Day ${d} 확인` }));
}
function startReview() {
  const items = dueList().map(cid => ({ cid, mode: S.settings.spell && S.w[cid].b >= 3 ? 'spell' : 'recall' }));
  runSession(items, { kind: 'review', title: '복습' });
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function runIntro(d, items, next) {
  setNav(null);
  const D = DAYS[d - 1]; let k = 0;
  function draw() {
    const c = card(items[k]);
    $app.innerHTML = `<div class="top"><button class="back" id="x">✕ 그만</button><span class="progress-txt">익히기 ${k + 1} / ${items.length}</span></div>
      <div class="bar"><i style="width:${100 * (k + 1) / items.length}%"></i></div>
      ${k === 0 ? `<div class="card"><b>Day ${d} · ${D.p}</b><div style="margin-top:4px">${esc(D.t)}</div><div class="small" style="margin-top:6px">한 장씩 소리 내어 읽으며 익혀요. 다 보면 영어만 보고 뜻을 떠올리는 확인이 이어져요.</div></div>` : ''}
      <div class="card">
        <div class="row"><div class="word grow" style="text-align:left">${esc(c.disp)}</div><button class="speak" id="sp" aria-label="발음">🔊</button></div>
        <div class="meanings">${meaningsHtml(c.mean)}</div>
        <div class="ex">${markWord(c.ex, c.raw)}<div class="ko">${esc(c.exKo)}</div></div>
      </div>
      <div class="answer-row"><button class="btn ghost" id="prev" ${k ? '' : 'disabled'}>이전</button><button class="btn" id="nx">${k < items.length - 1 ? '다음' : '확인 시작'}</button></div>`;
    document.getElementById('x').onclick = () => go('home');
    document.getElementById('sp').onclick = () => speak(c.en);
    document.getElementById('prev').onclick = () => { k--; draw(); };
    document.getElementById('nx').onclick = () => { if (k < items.length - 1) { k++; draw(); } else next(); };
    speak(c.en);
  }
  draw();
}

function runSession(queue, opt) {
  setNav(null);
  if (!queue.length) return go('home');
  const total = queue.length; const firstTry = {}; let done = 0, okFirst = 0;
  queue = queue.slice();
  function grade(item, ok) {
    const cid = item.cid;
    if (!(cid in firstTry)) {
      firstTry[cid] = ok; if (ok) okFirst++;
      logToday(opt.kind === 'learn' ? 'neu' : 'rev'); logToday(ok ? 'ok' : 'no');
      if (opt.kind === 'review') {
        const r = S.w[cid];
        if (ok) { r.b = Math.min(MASTER, r.b + 1); r.due = todayNum() + INTERVALS[r.b]; r.right = (r.right || 0) + 1; }
        else { r.b = 1; r.due = todayNum() + 1; r.wrong = (r.wrong || 0) + 1; }
      } else if (opt.kind === 'drill') {
        const r = S.w[cid]; if (!ok) { r.b = 1; r.due = todayNum() + 1; r.wrong = (r.wrong || 0) + 1; }
      } else if (opt.kind === 'learn' && !ok) {
        const r = S.w[cid]; if (r) r.wrong = (r.wrong || 0) + 1;
      }
      save();
    }
    if (ok) done++;
    else queue.splice(Math.min(queue.length, 3 + Math.floor(Math.random() * 3)), 0, { cid, mode: 'recall' }); // 틀린 카드는 몇 장 뒤에 다시
    queue.shift(); draw();
  }
  function finish() {
    if (opt.kind === 'learn') {
      const d = opt.day; const t = todayNum();
      DAYS[d - 1].w.forEach((_, i) => { const k = id(d, i); const r = S.w[k];
        if (!r) S.w[k] = { b: 1, due: t + 1, wrong: firstTry[k] === false ? 1 : 0, right: 0 };
        else if (r.b < MASTER) { r.b = Math.max(1, r.b); r.due = Math.min(r.due, t + 1); } });
      if (!S.learned.includes(d)) S.learned.push(d);
      S.learnedOn = S.learnedOn || {}; S.learnedOn[d] = t;
      save();
    }
    setNav(null);
    const pct = Math.round(100 * okFirst / total);
    $app.innerHTML = `<div class="center" style="padding-top:40px"><div class="big-emoji">${pct >= 90 ? '🏆' : pct >= 70 ? '👏' : '💪'}</div>
      <h1>${esc(opt.title)} 끝!</h1>
      <div class="sub">처음에 바로 맞힌 단어 ${okFirst} / ${total} (${pct}%)</div>
      ${opt.kind === 'learn' ? `<div class="card small" style="text-align:left">이 단어들은 내일 첫 복습에 나와요. 그다음은 3일, 7일, 14일, 30일 뒤에 나와요.</div>` : ''}
      <button class="btn" style="margin-top:20px" id="h">처음으로</button></div>`;
    document.getElementById('h').onclick = () => go('home');
  }
  function head() {
    return `<div class="top"><button class="back" id="x">✕ 그만</button><span class="progress-txt">${esc(opt.title)} · ${done} / ${total}</span></div>
      <div class="bar"><i style="width:${100 * done / total}%"></i></div>`;
  }
  function draw() {
    if (!queue.length) return finish();
    const item = queue[0]; const c = card(item.cid);
    if (item.mode === 'spell') return drawSpell(item, c);
    $app.innerHTML = head() + `<div class="card flash" id="fl">
        <div class="row" style="justify-content:center;gap:12px"><div class="word">${esc(c.disp)}</div><button class="speak" id="sp" aria-label="발음">🔊</button></div>
        <div class="hint" id="hint">뜻을 떠올린 다음 눌러서 확인</div>
        <div id="ans" style="display:none"><div class="meanings">${meaningsHtml(c.mean)}</div>
        <div class="ex">${markWord(c.ex, c.raw)}<div class="ko">${esc(c.exKo)}</div></div></div>
      </div>
      <div class="answer-row" id="btns" style="display:none"><button class="btn bad" id="no">몰랐어요</button><button class="btn good" id="ok">알았어요</button></div>`;
    document.getElementById('x').onclick = () => go('home');
    document.getElementById('sp').onclick = e => { e.stopPropagation(); speak(c.en); };
    const show = () => { document.getElementById('ans').style.display = ''; document.getElementById('hint').style.display = 'none'; document.getElementById('btns').style.display = ''; document.getElementById('fl').style.cursor = 'default'; };
    document.getElementById('fl').onclick = show;
    document.getElementById('no').onclick = () => grade(item, false);
    document.getElementById('ok').onclick = () => grade(item, true);
    speak(c.en);
  }
  function drawSpell(item, c) {
    const blanked = blankWord(c.ex, c.raw);
    $app.innerHTML = head() + `<div class="card">
        <div class="small">뜻을 보고 영어로 쓰세요 · 첫 글자 <b>${esc(c.en[0])}</b> · ${c.en.length}글자</div>
        <div class="meanings">${meaningsHtml(c.mean)}</div>
        ${blanked ? `<div class="ex">${blanked}<div class="ko">${esc(c.exKo)}</div></div>` : ''}
        <input class="spell" id="inp" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="영어 단어">
        <div id="res"></div>
      </div>
      <div id="act"><button class="btn" id="chk">확인</button>
      <button class="btn ghost" id="skip" style="margin-top:10px">모르겠어요</button></div>`;
    document.getElementById('x').onclick = () => go('home');
    const inp = document.getElementById('inp'); inp.focus();
    const check = giveUp => {
      const ans = inp.value.trim().toLowerCase().replace(/\s+/g, ' ');
      const ok = !giveUp && c.alts.includes(ans);
      inp.disabled = true; speak(c.en);
      document.getElementById('res').innerHTML = ok ? `<div class="result ok">정답! ${esc(c.disp)}</div>`
        : `<div class="result no">정답: ${esc(c.disp)}</div>${ans && !giveUp ? `<div class="small">쓴 답: ${esc(ans)}</div>` : ''}`;
      document.getElementById('act').innerHTML = `<button class="btn" id="nx">다음</button>`;
      document.getElementById('nx').onclick = () => grade(item, ok);
    };
    document.getElementById('chk').onclick = () => check(false);
    document.getElementById('skip').onclick = () => check(true);
    inp.onkeydown = e => { if (e.key === 'Enter' && inp.value.trim()) check(false); };
  }
  draw();
}

// ---------- 시작 ----------
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
go('home');
