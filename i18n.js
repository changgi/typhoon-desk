/*!
 * i18n.template.js v2.1 — KO/EN bilingual overlay, zero network requests.
 *
 *   <script src="./i18n.js" data-base="ko" data-slot=".topbar__inner" data-theme="light" defer></script>
 *
 * Language resolution, highest priority first:
 *   1. URL            ?lang=ko | ?lang=en      (explicit; remembered for this browser)
 *   2. localStorage   i18n-lang                (the visitor pressed KO | EN)
 *   3. automatic      timezone Asia/Seoul or navigator.language "ko*" → ko, else en
 * Search/preview bots are left on the base language so the Korean original stays indexed.
 *
 * The KO/EN control sits in the header (data-slot); on ≤640px, or inside a header that
 * has backdrop-filter/transform, it moves to <body> as a fixed 44×44 pill (a fixed child
 * of a filtered element would be positioned by that element, not the viewport).
 * <html lang> and data-lang are set synchronously so hub-nav.js (which watches them)
 * follows without extra wiring.
 *
 * Dictionary keys are Korean strings exactly as rendered; values are the English edition.
 * Inline markup (<em>, <b>, <a>) is allowed in values.
 */
(function () {
  'use strict';

  var DICT = {
"01 — 입력": "01 — input",
"02 — 경로": "02 — track",
"03 — 접근": "03 — approach",
"04 — 강도": "04 — intensity",
"05 — 보고서": "05 — report",
"06 — 규칙": "06 — rules",
"08-27 04:30 (보간)": "08-27 04:30 (interpolated)",
"120분": "120 min",
"15분": "15 min",
"300km 진입": "enters 300 km",
"300km 진입 시각": "Time entering 300 km",
"30분": "30 min",
"60분": "60 min",
"GitHub 저장소": "GitHub repository",
"HANUL · 가상 표본": "HANUL · synthetic sample",
"MIT 라이선스": "MIT licence",
"Markdown 저장": "Save Markdown",
"Typhoon Desk 홈": "Typhoon Desk home",
"© 2026 송창기 · MIT License · 개인정보 처리 없음(no server)": "© 2026 Song Chang-gi · MIT License · no personal data processed (no server)",
"· 외부 CDN 0 · 해안선 Natural Earth(PD)": "· zero external CDN · coastlines Natural Earth (PD)",
"값": "Value",
"강도": "Intensity",
"강도 곡선": "Intensity curve",
"강풍반경이 비어 있으면 원을 그리지 않고, 풍속이 비어 있으면 곡선을 끊습니다. 기압만으로 풍속을 추정해 채우지 않습니다.": "When the wind radius is blank no ring is drawn; when wind is blank the curve breaks. Wind is never estimated from pressure.",
"거리": "Distance",
"거리 곡선 — 가로축은 시각, 세로축은 지점까지의 거리": "Distance curve — time across, distance to the point up",
"거리는 지금 고른 지점까지의 대권거리(km)입니다. 이동 속도는 다음 지점까지의 거리를 경과 시간으로 나눈 값입니다.": "Distance is the great-circle distance (km) to the point currently selected. Forward speed is the distance to the next fix divided by the elapsed time.",
"경도": "Lon",
"경로": "Track",
"경로 도해": "Track chart",
"경로 한 장": "one chart of its track",
"계산 규칙": "Calculation rules",
"계산하기": "Compute",
"구분자는 탭·쉼표·세미콜론·파이프를 스스로 판별합니다. 시각은 입력한 표기를 그대로 씁니다(시간대 변환 없음).": "The delimiter is detected (tab, comma, semicolon, pipe). Times are used exactly as written — no timezone conversion.",
"규칙": "Rules",
"기압": "hPa",
"내 표 넣기": "Use my own table",
"등급": "Class",
"등급 구간": "Intensity bands",
"등급 범례": "Class legend",
"만든 사람": "Made by",
"머문 시간": "Time inside",
"모든 문장에 그 숫자가 나온 조건(지점·보간 간격·지점 수)을 함께 적습니다. 문장은 확인 목록이고, 예보가 아닙니다.": "Every sentence carries the conditions that produced it (point, interpolation step, fix count). They are a checklist, not a forecast.",
"무엇을 계산하고, 무엇은 하지 않는가": "What it computes, and what it will not do",
"문장 복사": "Copy sentences",
"바닥글 링크": "Footer links",
"반경": "Radius",
"버전": "Version",
"벗어남": "Leaves",
"베스트트랙": "Best track",
"베스트트랙 표": "Best-track table",
"베스트트랙 표를 붙여넣으면 이동 거리·속도·강도 등급을 계산해 지도에 그리고, 지정한 지점까지 가장 가까운 시각과 거리를 30분 간격으로 계산합니다. 예보가 아니라 이미 지나온 경로의 계산입니다.": "Paste a best-track table and it computes track length, forward speed and intensity class, draws the track on a chart, and finds the closest moment and distance to a point you choose at 30-minute steps. Not a forecast — a calculation of the track already past.",
"베스트트랙 한 장을 경로·강도·최근접 시각으로 바꾸는 정적 페이지입니다. 예보가 아니라 기록의 계산이고, 붙여넣은 자료는 브라우저를 떠나지 않습니다.": "A static page that turns one best-track table into a track, an intensity curve and a closest-approach time. It computes the record, not a forecast, and pasted data never leaves the browser.",
"보간": "interpolated",
"보간 간격": "Step",
"보고서": "Report",
"붙여넣은 표는 어디로도 전송되지 않고, 저장되지도 않습니다. 이 페이지는 서버 없이 브라우저에서만 계산합니다. 재난 판단에는 기상청 공식 발표를 함께 보세요.": "The pasted table is never sent anywhere and never stored. This page computes inside your browser with no server. For disaster decisions, check the official warnings from the Korea Meteorological Administration as well.",
"비우기": "Clear",
"사용 안내": "How to use",
"서울까지 가장 가까운 거리": "Closest distance to Seoul",
"소스": "Source",
"숫자에 조건을 붙여": "Numbers, with their conditions",
"시각": "Time",
"시각별 최대 풍속 곡선": "Peak wind by time",
"시각은 표기 그대로": "Times exactly as written",
"시간": "Hours",
"어디로, 얼마나 빠르게 지나갔나": "Where it went, and how fast",
"얼마나 세게 지나갔나": "How hard it passed",
"없는 값을 지어내지 않음": "No invented values",
"예보가 아니라 기록": "A record, not a forecast",
"우리 지점에 가장 가까운 때": "When it came closest to your point",
"위도": "Lat",
"이 도구는 브라우저에서 표를 계산합니다. JavaScript를 켜 주세요.": "This tool computes tables in your browser. Please enable JavaScript.",
"인쇄 · PDF": "Print · PDF",
"일시·위도·경도가 있으면 됩니다. 풍속(m/s 또는 kt)·중심기압·강풍반경은 있으면 함께 읽고, 없으면 그 칸을 비워 둡니다. 첫 줄이 머리글이면 이름으로 열을 찾고, 없으면 앞에서부터 일시·위도·경도·풍속·기압·반경 순서로 읽습니다.": "All it needs is time, latitude and longitude. Wind (m/s or kt), central pressure and wind radius are read when present and left blank otherwise. When the first line is a header the columns are matched by name; otherwise the order is time, lat, lon, wind, pressure, radius.",
"입력한 시각을 시간대 변환 없이 그대로 씁니다. UTC로 적힌 표를 KST로 바꾸지 않으니, 출처의 시간대를 확인해 적어 두세요.": "Input times are used exactly as given, with no timezone conversion. A UTC table is not shifted to KST — write the source timezone down next to it.",
"입력한 지점 사이를 직선으로 잇는 보간입니다. 경로에 없는 미래를 만들지 않고, 지점 사이 30분 위치는 「보간」이라고 표시합니다.": "The line between two fixes is a straight interpolation. It does not invent the future, and every 30-minute position between fixes is marked as interpolated.",
"전송": "Sent",
"점은 6시간 간격 관측 지점이고 색은 강도 등급입니다. 원은 입력한 강풍반경이며, 반경이 없는 지점에는 원을 그리지 않습니다. 해안선은 Natural Earth 110m(퍼블릭 도메인)을 도해용으로 줄인 것입니다.": "Dots are 6-hour fixes coloured by intensity class. Rings are the wind radii you supplied; where a radius is missing no ring is drawn. Coastlines are Natural Earth 110m (public domain), simplified for drawing.",
"접근": "Approach",
"접근 상태": "Movement",
"주요 섹션": "Main sections",
"지점": "Point",
"지점 적용": "Apply point",
"지점까지의 거리 곡선": "Distance to the point",
"지점별 거리": "Distance by fix",
"지점을 고르면 보간한 경로 전체에서 가장 가까운 시각과 거리를 찾고, 100·200·300·500km 원에 처음 든 시각을 계산합니다. 보간은 입력한 두 지점 사이를 직선으로 잇는 것이지 예측이 아닙니다.": "Choose a point and it finds the closest moment and distance across the interpolated track, plus the first time the track entered the 100, 200, 300 and 500 km rings. Interpolation joins two given fixes with a straight line — it is not a prediction.",
"진입": "Enters",
"총 이동 거리 (km)": "Track length (km)",
"최고 등급": "Peak class",
"최근접": "closest",
"최근접 거리 (km)": "Closest distance (km)",
"최근접 시각": "Closest time",
"최대 풍속": "Peak wind",
"최대 풍속 (m/s)": "Peak wind (m/s)",
"최저 중심기압": "Lowest pressure",
"최저 중심기압 (hPa)": "Lowest pressure (hPa)",
"태풍 경로 지도": "Typhoon track map",
"태풍 경로 한 장": "Typhoon track chart",
"태풍 한 줄,": "One typhoon line,",
"파일 선택": "Choose a file",
"표": "Table",
"표 CSV 저장": "Save table CSV",
"표 넣기로 바로 가기": "Skip to the table",
"표를 그대로 붙여넣으세요": "Paste the table as it is",
"표본": "Sample",
"표본 다시 열기": "Reopen the sample",
"표본 지점": "sample fixes",
"표본 태풍 열기": "Open the sample typhoon",
"표본 태풍 요약": "Sample typhoon summary",
"표본 태풍의 경로 도해": "Sketch of the sample track",
"풍속": "Wind",
"풍속 등급은 기상청 기준(2020 개편)입니다 — 열대저압부 17m/s 미만, 열대폭풍 17~24, 강한 열대폭풍 25~32, 태풍 33~43, 강한 태풍 44~53, 초강력 태풍 54 이상.": "Classes follow the Korea Meteorological Administration scale (2020 revision) — tropical depression below 17 m/s, tropical storm 17–24, severe tropical storm 25–32, typhoon 33–43, strong typhoon 44–53, super typhoon 54 and above.",
"풍속이 비어 있는 지점은 곡선에서 끊깁니다 — 없는 값을 0으로 채우지 않습니다.": "Fixes with no wind break the curve — missing values are not filled with zero.",
"합성": "synthetic",
"항목": "Item"
};
  var RULES = [];
  var TITLE_EN = "Typhoon Desk — one chart of its track";
  var META_EN = {"description": "Paste a best-track table and it computes track length, forward speed and intensity class, draws the track, and finds the closest moment and distance to a point you choose at 30-minute steps. Data never leaves your browser.", "og:locale": "en_US", "og:title": "One typhoon line, one chart of its track", "og:description": "Paste a best-track table: track, intensity, closest-approach time as a chart and a timeline. Pasted data is never sent.", "og:image:alt": "Typhoon Desk screen — a typhoon track and its intensity curve", "twitter:title": "Typhoon Desk — one chart of its track", "twitter:description": "Paste a best track: track, intensity and closest-approach time, computed inside your browser."};
  var SITE_CSS = "";

  var KO = /[\uac00-\ud7af]/;
  var KO_G = /[\uac00-\ud7af]/g;
  var LS_KEY = 'i18n-lang';
  var BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|pinterest|kakaotalk|telegrambot|whatsapp|discordbot/i;

  var script = document.currentScript || document.querySelector('script[src*="i18n.js"]');
  var ds = (script && script.dataset) || {};
  var slotSel = ds.slot || '';
  var baseLang = (ds.base || 'ko').toLowerCase().slice(0, 2) === 'en' ? 'en' : 'ko';
  if (ds.key) LS_KEY = ds.key;

  var params = null;
  try { params = new URLSearchParams(location.search); } catch (e) { params = null; }

  function paramLang() {
    try {
      var v = String((params && params.get('lang')) || '').toLowerCase();
      return v === 'en' || v === 'ko' ? v : '';
    } catch (e) { return ''; }
  }

  function storedLang() {
    try {
      var v = String(localStorage.getItem(LS_KEY) || '').toLowerCase();
      return v === 'en' || v === 'ko' ? v : '';
    } catch (e) { return ''; }
  }

  function remember(lang) {
    try { localStorage.setItem(LS_KEY, lang); } catch (e) { /* private mode */ }
  }

  function autoLang() {
    try {
      if (BOT.test(navigator.userAgent || '')) return baseLang;
      var tz = '';
      try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { tz = ''; }
      var nav = String(navigator.language || navigator.userLanguage || '').toLowerCase();
      if (tz === 'Asia/Seoul' || nav.indexOf('ko') === 0) return 'ko';
      return 'en';
    } catch (e) { return baseLang; }
  }

  var qLang = paramLang();
  var lang, source;
  if (qLang) {
    lang = qLang;
    source = 'url';
    remember(lang);          // a shared ?lang=en link keeps its language on later pages
  } else {
    var s = storedLang();
    if (s) { lang = s; source = 'stored'; }
    else { lang = autoLang(); source = 'auto'; }
  }
  var isEN = lang === 'en';

  /* 계열 내비(hub-nav.js)가 실행 순서와 무관하게 같은 언어를 보도록 즉시 동기화한다. */
  try {
    document.documentElement.lang = lang;
    document.documentElement.setAttribute('data-lang', lang);
    document.documentElement.setAttribute('data-i18n-source', source);
  } catch (e) { /* noop */ }

  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

  function lookup(s) {
    var k = norm(s);
    if (!k || !KO.test(k)) return null;
    return Object.prototype.hasOwnProperty.call(DICT, k) ? DICT[k] : null;
  }

  /* Dynamic strings (counts, dates, numbers) — an ordered rule list per site. */
  /* 억원 → KRW with a readable magnitude (437억원 → KRW 43.7bn, 74,000억원 → KRW 7.4tn). */
  function eok(n) {
    if (!isFinite(n)) return null;
    var v, u;
    if (n >= 10000) { v = n / 10000; u = 'tn'; }
    else if (n >= 10) { v = n / 10; u = 'bn'; }
    else { v = n * 100; u = 'm'; }
    var d = v >= 100 ? 0 : 1;
    return 'KRW ' + v.toFixed(d).replace(/\.0$/, '') + u;
  }

  function ruleify(s) {
    if (!KO.test(s)) return null;
    var out = s;
    for (var i = 0; i < RULES.length; i++) {
      var r = RULES[i], fmt = r[3] || '';
      try {
        if (fmt === 'eok') {
          out = out.replace(new RegExp(r[0], r[1] || 'g'), function (m, g1) {
            var t = eok(parseFloat(String(g1).replace(/,/g, '')));
            return t == null ? m : t;
          });
        } else {
          out = out.replace(new RegExp(r[0], r[1] || 'g'), r[2]);
        }
      } catch (e) { /* noop */ }
    }
    /* Accept a partial rule pass when most of the Korean is gone — the echo of a
       user's own query (?q=진료기록부) legitimately stays in Korean. */
    if (out === s) return null;
    var before = (s.match(KO_G) || []).length, after = (out.match(KO_G) || []).length;
    return !after || after <= before * 0.4 ? out : null;
  }

  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt', 'aria-description'];

  function applyAttrs(root) {
    var els = root.querySelectorAll('[placeholder],[aria-label],[title],[alt],[aria-description]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], tag = (el.tagName || '').toLowerCase();
      if (tag === 'script' || tag === 'style') continue;
      for (var j = 0; j < ATTRS.length; j++) {
        var a = ATTRS[j], v = el.getAttribute(a);
        if (!v || !KO.test(v)) continue;
        var t = lookup(v) || ruleify(v);
        if (t != null) el.setAttribute(a, t);
      }
    }
  }

  /* A text node inside <pre>/<code> can hold several lines; translate line by line so the
     terminal layout and its indentation survive. */
  function applyLines(n) {
    var raw = n.nodeValue;
    if (raw.indexOf('\n') < 0) return null;
    var lines = raw.split('\n'), hit = false;
    for (var i = 0; i < lines.length; i++) {
      var m = lines[i].match(/^(\s*)([\s\S]*?)(\s*)$/);
      if (!m || !KO.test(m[2])) continue;
      var t = lookup(m[2]) || ruleify(m[2]);
      if (t != null) { lines[i] = m[1] + t + m[3]; hit = true; }
    }
    return hit ? lines.join('\n') : null;
  }

  function applyTextNodes(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var jobs = [], n, t, r;
    while ((n = walker.nextNode())) {
      if (!n.nodeValue || !KO.test(n.nodeValue)) continue;
      var parent = (n.parentNode && n.parentNode.nodeName || '').toLowerCase();
      if (parent === 'script' || parent === 'style') continue;   /* JS/CSS 문자열은 건드리지 않는다 */
      t = lookup(n.nodeValue);
      if (t != null) { jobs.push([n, t, 1]); continue; }
      var pl = applyLines(n);
      if (pl != null) { jobs.push([n, pl, 0]); continue; }
      r = ruleify(n.nodeValue);
      if (r != null) jobs.push([n, r, 0]);
    }
    for (var i = 0; i < jobs.length; i++) {
      if (!jobs[i][2]) { jobs[i][0].nodeValue = jobs[i][1]; continue; }
      var raw = jobs[i][0].nodeValue;
      var lead = (raw.match(/^\s*/) || [''])[0];
      var trail = (raw.match(/\s*$/) || [''])[0];
      jobs[i][0].nodeValue = lead + jobs[i][1] + trail;
    }
  }

  /* Block pass: a sentence split by inline markup (<b>, <br>, <em>) is matched whole.
     Only an element that holds Korean in its *own* text nodes qualifies — a decorative
     container (<div class="ph"><span class="dots">…</span><b>실측 규모</b></div>) whose
     Korean sits inside styled children keeps its structure; the child is translated by
     the text-node pass instead. Interactive or media descendants are never replaced
     unless the EN edition carries its own <a>/<button> markup. */
  var BLOCK_SEL = 'h1,h2,h3,h4,h5,h6,p,li,td,th,summary,figcaption,dt,dd,blockquote,caption,label,div,strong,em,b,small';
  var GUARD = 'a,button,input,select,textarea,img,svg,video,iframe,audio,[role="button"],[onclick]';

  function ownText(el) {
    var s = '';
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) s += n.nodeValue;
    }
    return s;
  }

  function applyBlocks(root) {
    var els = root.querySelectorAll(BLOCK_SEL);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (!el.children.length) continue;
      if (!KO.test(ownText(el))) continue;
      if (!KO.test(el.textContent)) continue;
      var t = lookup(el.innerText) || lookup(el.textContent);
      if (t == null) continue;
      if (el.querySelector(GUARD) && t.indexOf('<a ') === -1 && t.indexOf('<button') === -1) continue;
      el.innerHTML = t;
    }
  }

  function setMeta() {
    if (!isEN) return;
    if (TITLE_EN && document.title !== TITLE_EN) document.title = TITLE_EN;
    for (var k in META_EN) {
      if (!Object.prototype.hasOwnProperty.call(META_EN, k)) continue;
      var el = document.querySelector('meta[name="' + k + '"],meta[property="' + k + '"]');
      if (el) el.setAttribute('content', META_EN[k]);
    }
  }

  var applying = false;
  function applyAll() {
    if (applying) return;
    applying = true;
    try {
      if (document.body) {
        applyBlocks(document.body);
        applyTextNodes(document.body);
        applyAttrs(document.body);
      }
      setMeta();
    } finally { applying = false; }
  }

  /* ── KO/EN control — header slot, fixed pill as fallback ─────────────────── */
  var CSS = '' +
    '.ls{--ls-line:rgba(127,127,127,.42);--ls-hover:rgba(127,127,127,.14);--ls-on:rgba(127,127,127,.20);' +
    '--ls-ink:#0f172a;color:var(--ls-ink);' +
    'display:inline-flex;align-items:center;gap:0;flex:0 0 auto;padding:2px;border:1px solid var(--ls-line);' +
    'border-radius:999px;font:800 12px/1 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;' +
    'letter-spacing:.04em;vertical-align:middle}' +
    '.ls[data-ink="light"]{--ls-ink:#f5f7fa;--ls-line:rgba(255,255,255,.46);--ls-hover:rgba(255,255,255,.16);--ls-on:rgba(255,255,255,.24)}' +
    '.ls a{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;padding:0 10px;' +
    'border-radius:999px;color:var(--ls-ink);text-decoration:none;transition:background-color .18s,color .18s}' +
    '.ls a:hover{background:var(--ls-hover)}' +
    '.ls a:focus-visible{outline:2px solid currentColor;outline-offset:2px}' +
    '.ls a[aria-current="true"]{background:var(--ls-on);text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:2px}' +
    '.ls-sep{width:1px;height:14px;background:var(--ls-line)}' +
    '.ls .ls-d{display:contents}' +
    '.ls .ls-m{display:none}' +
    '@media (max-width:640px){.ls .ls-d{display:none}.ls .ls-m{display:inline-flex}}' +
    /* 떠 있는 필: backdrop-filter/transform 이 걸린 헤더 안에서는 position:fixed 의 기준이
       그 헤더가 되므로 body 로 옮겨 단다. 어두운 판 위에서도 4.5:1 이 넘는 밝은 잉크. */
    '.ls[data-placed="float"]{position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147483000;' +
    '--ls-ink:#f8fafc;--ls-line:rgba(255,255,255,.46);--ls-hover:rgba(255,255,255,.16);--ls-on:rgba(255,255,255,.24);' +
    'background:rgba(18,22,30,.92);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);' +
    'box-shadow:0 6px 22px rgba(0,0,0,.28)}' +
    '.ls[data-placed="float"] a{min-width:44px;min-height:44px}' +
    '#ls-fixed{position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147483000;' +
    'background:rgba(18,22,30,.92);color:#f8fafc;--ls-ink:#f8fafc;--ls-line:rgba(255,255,255,.46);' +
    '--ls-hover:rgba(255,255,255,.16);--ls-on:rgba(255,255,255,.24);' +
    '-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 6px 22px rgba(0,0,0,.28)}' +
    '#ls-fixed a{min-width:44px;min-height:44px}' +
    '#ls-fixed[data-inv="1"]{background:rgba(255,255,255,.94);color:#0f172a;--ls-ink:#0f172a;' +
    '--ls-line:rgba(15,23,42,.20);--ls-hover:rgba(15,23,42,.06);--ls-on:rgba(15,23,42,.12)}' +
    '@media print{.ls,#ls-fixed{display:none}}';

  function hrefFor(target) {
    var u;
    try { u = new URL(location.href); } catch (e) {
      return target === 'en' ? '?lang=en' : '?lang=ko';
    }
    u.searchParams.set('lang', target);   /* KO 쪽도 lang=ko 로 못 박아 공유·재방문에 같은 언어가 뜨게 */
    return u.pathname + (u.search || '') + u.hash;
  }

  function esc(s) { return String(s).replace(/"/g, '%22').replace(/</g, '%3C'); }

  function buildSwitch() {
    if (document.getElementById('ls-fixed') || document.querySelector('.ls')) return;
    var st = document.createElement('style');
    st.textContent = CSS + SITE_CSS;
    document.head.appendChild(st);

    var box = document.createElement('div');
    box.className = 'ls';
    box.setAttribute('data-ink', ds.ink || 'dark');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', isEN ? 'Language' : 'Language / 언어');
    box.innerHTML =
      '<span class="ls-d">' +
      '<a href="' + esc(hrefFor('ko')) + '" lang="ko" hreflang="ko" data-set="ko"' + (isEN ? '' : ' aria-current="true"') + '>KO</a>' +
      '<span class="ls-sep" aria-hidden="true"></span>' +
      '<a href="' + esc(hrefFor('en')) + '" lang="en" hreflang="en" data-set="en"' + (isEN ? ' aria-current="true"' : '') + '>EN</a>' +
      '</span>' +
      '<a class="ls-m" href="' + esc(hrefFor(isEN ? 'ko' : 'en')) + '" lang="' + (isEN ? 'ko' : 'en') + '"' +
      ' data-set="' + (isEN ? 'ko' : 'en') + '" hreflang="' + (isEN ? 'ko' : 'en') + '"' +
      ' aria-label="' + (isEN ? 'View in Korean' : 'View in English') + '">' +
      (isEN ? 'KO' : 'EN') + '</a>';

    /* 토글 클릭 = 수동 선택 → localStorage 에 남겨 다음 페이지·재방문에도 유지. */
    box.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target;
      while (a && a !== box && !(a.getAttribute && a.getAttribute('data-set'))) a = a.parentNode;
      if (a && a !== box) remember(a.getAttribute('data-set'));
    });

    var host = null;
    if (slotSel) {
      try { host = document.querySelector(slotSel); } catch (e) { host = null; }
    }

    function narrow() {
      try { return window.matchMedia('(max-width:640px)').matches; } catch (e) { return false; }
    }
    /* 헤더에 backdrop-filter 가 있으면 fixed 자식이 뷰포트가 아니라 그 헤더 기준으로
       놓인다 → body 로 옮긴다(transform 은 애니메이션 중인 헤더까지 끌어내지 않도록 보지 않는다). */
    function filtered(el) {
      try {
        var cs = window.getComputedStyle(el);
        var v = cs.backdropFilter || cs.webkitBackdropFilter || '';
        return !!v && v !== 'none';
      } catch (e) { return false; }
    }
    function place() {
      if (!host) {
        box.id = 'ls-fixed';
        box.setAttribute('data-placed', 'float');
        if (box.parentNode !== document.body) document.body.appendChild(box);
        return;
      }
      var float = narrow() || filtered(host);
      var target = float ? document.body : host;
      if (box.parentNode !== target) target.appendChild(box);
      box.setAttribute('data-placed', float ? 'float' : 'header');
    }
    place();
    if (window.matchMedia) {
      try {
        var mq = window.matchMedia('(max-width:640px)');
        if (mq.addEventListener) mq.addEventListener('change', place);
        else if (mq.addListener) mq.addListener(place);
      } catch (e) { /* noop */ }
    }
    window.addEventListener('resize', place, { passive: true });
  }

  function start() {
    if (isEN) applyAll();
    buildSwitch();
    if (!isEN) return;
    // dynamic content (React views, hub-nav, tab panels) — re-apply as it appears
    var pending = false;
    var obs = new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () { pending = false; applyAll(); }, 60);
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function boot() {
    var delay = Number(ds.delay || 0);
    if (ds.when === 'load') setTimeout(start, delay || 150);
    else start();
  }
  if (document.readyState === 'complete') boot();
  else if (ds.when === 'load') window.addEventListener('load', boot);
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
