/*!
 * track.js — 태풍 베스트트랙 계산 엔진 (의존 0).
 *
 * 하는 일: 표(붙여넣기) → 시각·위도·경도·풍속·기압·반경 읽기 → 등급 분류
 *          → 이동 거리·속도·방위 → 지점까지의 거리 → 30분 간격 보간 → 최근접 시각
 *          → 차트 좌표 → 문장 재료(구조화된 findings).
 *
 * 하지 않는 일: 예보. 입력한 두 지점 사이를 직선으로 잇는 보간일 뿐이고,
 *               경로에 없는 시각의 위치를 "예측"하지 않는다. 바람 반경을 지어내지 않는다.
 */

export const KT_TO_MS = 0.514444;
const R_EARTH = 6371.0088;
const RAD = Math.PI / 180;

/* ── 기하 ──────────────────────────────────────────────────────────────── */

export function normLon(lon) {
  let x = Number(lon);
  if (!Number.isFinite(x)) return null;
  x = ((x + 180) % 360 + 360) % 360 - 180;
  return x;
}

export function haversineKm(a, b) {
  const dLat = (b.lat - a.lat) * RAD;
  const dLon = (b.lon - a.lon) * RAD;
  const la1 = a.lat * RAD;
  const la2 = b.lat * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function bearingDeg(a, b) {
  const la1 = a.lat * RAD;
  const la2 = b.lat * RAD;
  const dLon = (b.lon - a.lon) * RAD;
  const y = Math.sin(dLon) * Math.cos(la2);
  const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dLon);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

export function compass16(deg) {
  const names = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return names[Math.round(((Number(deg) || 0) % 360) / 22.5) % 16];
}

/* ── 시각 ──────────────────────────────────────────────────────────────── */

/** "2026-08-25 06:00" · "2026-08-25T06:00Z" · "2026/08/25 06" · "2026082506" · "08-25 06:00" → 분(UTC 기준, 표기 그대로). */
export function parseTime(raw) {
  let s = String(raw == null ? "" : raw).trim().replace(/[()Zz]/g, " ").replace(/\s+/g, " ").trim();
  if (!s) return null;
  s = s.replace(/[년월]/g, "-").replace(/일/g, " ").replace(/시/g, ":").replace(/분/g, "");
  s = s.replace(/\s*([-./])\s*/g, "$1").replace(/\s*:\s*/g, ":").replace(/\s+/g, " ").trim();
  let m = s.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})[ T]?(\d{1,2})?[:.]?(\d{2})?/);
  if (m) {
    const y = +m[1], mo = +m[2], d = +m[3], h = +(m[4] || 0), mi = +(m[5] || 0);
    return stamp(y, mo, d, h, mi, raw);
  }
  m = s.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})?$/);
  if (m) return stamp(+m[1], +m[2], +m[3], +m[4], +(m[5] || 0), raw);
  m = s.match(/^(\d{4})(\d{2})(\d{2})(\d{2})$/);
  if (m) return stamp(+m[1], +m[2], +m[3], +m[4], 0, raw);
  m = s.match(/^(\d{1,2})[-./](\d{1,2})[ T]?(\d{1,2})?[:.]?(\d{2})?$/);
  if (m) return stamp(2026, +m[1], +m[2], +(m[3] || 0), +(m[4] || 0), raw);
  return null;
}

function stamp(y, mo, d, h, mi, raw) {
  if (!(y >= 1900 && y <= 2100) || !(mo >= 1 && mo <= 12) || !(d >= 1 && d <= 31) || !(h >= 0 && h <= 23) || !(mi >= 0 && mi <= 59)) {
    return null;
  }
  const ms = Date.UTC(y, mo - 1, d, h, mi);
  const dt = new Date(ms);
  if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;   // 2월 31일 같은 값
  return { minutes: Math.round(ms / 60000), raw: String(raw).trim() };
}

export function fmtTime(minutes, withDate = true) {
  const d = new Date(Number(minutes) * 60000);
  const p = (n) => String(n).padStart(2, "0");
  const hhmm = `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
  if (!withDate) return hhmm;
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${hhmm}`;
}

export function fmtDay(minutes, lang = "ko") {
  const d = new Date(Number(minutes) * 60000);
  const p = (n) => String(n).padStart(2, "0");
  return lang === "en" ? `${p(d.getUTCMonth() + 1)}/${p(d.getUTCDate())}` : `${+p(d.getUTCMonth() + 1)}.${p(d.getUTCDate())}`;
}

/* ── 읽기 ──────────────────────────────────────────────────────────────── */

const HEADER_HINTS = {
  time: ["일시", "시각", "시간", "날짜", "time", "date", "utc", "kst", "timestamp"],
  lat: ["위도", "lat", "latitude", "북위"],
  lon: ["경도", "lon", "lng", "long", "longitude", "동경"],
  wind: ["풍속", "최대풍속", "wind", "wspd", "vmax", "ms", "kt", "kts", "m/s"],
  pressure: ["기압", "중심기압", "pressure", "pres", "hpa", "mb", "mslp"],
  radius: ["반경", "강풍반경", "radius", "rmw", "r34", "r50"],
  note: ["비고", "note", "remark", "comments", "강도", "grade", "class"],
};

export function detectDelimiter(text) {
  const line = String(text || "").split(/\r?\n/).find((l) => l.trim() && !l.trim().startsWith("#")) || "";
  let inQ = false;
  const count = { "\t": 0, ",": 0, ";": 0, "|": 0 };
  for (const ch of line) {
    if (ch === '"') inQ = !inQ;
    else if (!inQ && ch in count) count[ch] += 1;
  }
  const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
  if (best && best[1] > 0) return best[0];
  return /\s{2,}|\s/.test(line) ? " " : ",";
}

export function parseLine(line, delim) {
  if (delim === " ") return line.trim().split(/\s+/);
  const out = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; } else inQ = false;
      } else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === delim) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

function headerRole(cell) {
  const c = String(cell || "").toLowerCase().replace(/\s+/g, "");
  if (!c) return null;
  for (const [role, words] of Object.entries(HEADER_HINTS)) {
    if (words.some((w) => c.includes(w))) return role;
  }
  return null;
}

function toNum(cell) {
  if (cell == null) return null;
  const s = String(cell).replace(/[,+]/g, "").replace(/[^\d.\-]/g, "");
  if (!s || s === "-" || s === ".") return null;
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
}

export function toLat(cell) {
  const s = String(cell == null ? "" : cell).toUpperCase().trim();
  const v = toNum(s);
  if (v == null || Math.abs(v) > 90) return null;
  if (/S/.test(s)) return -Math.abs(v);
  if (/N/.test(s)) return Math.abs(v);
  return v;
}

export function toLon(cell) {
  const s = String(cell == null ? "" : cell).toUpperCase().trim();
  const v = toNum(s);
  if (v == null) return null;
  if (/W/.test(s)) return -Math.abs(v);
  if (Math.abs(v) > 180) return normLon(v);   // 0~360 표기(233.5 → -126.5)
  return v;
}

/** 표를 읽는다. 성공한 행과 실패한 행을 모두 돌려주고, 실패는 이유를 남긴다. */
export function parseTrack(text) {
  const src = String(text || "").replace(/^\uFEFF/, "");
  const lines = src.split(/\r?\n/);
  const rows = [];
  const errors = [];
  const warnings = [];
  const delim = detectDelimiter(src);
  let roles = null;
  let unit = "ms";
  let dataSeen = 0;

  lines.forEach((line, idx) => {
    const t = line.trim();
    if (!t || t.startsWith("#") || t.startsWith("//")) return;
    const cells = parseLine(t, delim);
    if (!roles) {
      const guessed = cells.map(headerRole);
      if (guessed.filter(Boolean).length >= 2) {
        roles = {};
        guessed.forEach((role, i) => { if (role && roles[role] == null) roles[role] = i; });
        if (roles.wind != null && /kt|knot|노트/i.test(cells[roles.wind] || "")) unit = "kt";
        if (roles.time == null) {
          const ti = guessed.findIndex((r) => r === "time");
          if (ti >= 0) roles.time = ti;
        }
        return;
      }
      roles = { time: 0, lat: 1, lon: 2, wind: 3, pressure: 4, radius: 5, note: 6 };
      if (cells.length >= 5 && /\d{4}/.test(cells[0])) {
        // 머리글 없는 표 — 그대로 진행
      }
    }
    dataSeen++;
    const lineNo = idx + 1;
    const get = (role) => (roles[role] == null ? null : cells[roles[role]]);
    const time = parseTime(get("time") ?? cells[0]);
    const lat = toLat(get("lat") ?? cells[1]);
    const lon = toLon(get("lon") ?? cells[2]);
    if (!time) { errors.push({ line: lineNo, code: "time", raw: t.slice(0, 80) }); return; }
    if (lat == null || lon == null) { errors.push({ line: lineNo, code: "coord", raw: t.slice(0, 80) }); return; }
    const windRaw = toNum(get("wind"));
    const windMs = windRaw == null ? null : (unit === "kt" ? windRaw * KT_TO_MS : windRaw);
    const pressure = toNum(get("pressure"));
    const radius = toNum(get("radius"));
    const note = get("note") ? String(get("note")).trim() : "";
    rows.push({
      line: lineNo,
      time: time.minutes,
      rawTime: time.raw,
      lat,
      lon: normLon(lon),
      windMs: windMs == null ? null : Math.round(windMs * 10) / 10,
      windRaw,
      pressure: pressure == null ? null : Math.round(pressure),
      radiusKm: radius && radius > 0 ? Math.round(radius) : null,
      note,
    });
  });

  if (!dataSeen) errors.push({ line: 0, code: "empty", raw: "" });

  rows.sort((a, b) => a.time - b.time);
  const dedup = [];
  for (const r of rows) {
    if (dedup.length && dedup[dedup.length - 1].time === r.time) {
      warnings.push({ line: r.line, code: "duplicate" });
      continue;
    }
    dedup.push(r);
  }
  if (dedup.length >= 2) {
    const gaps = [];
    for (let i = 1; i < dedup.length; i++) gaps.push((dedup[i].time - dedup[i - 1].time) / 60);
    const maxGap = Math.max(...gaps);
    if (maxGap > 24) warnings.push({ line: 0, code: "gap", hours: Math.round(maxGap) });
  }
  if (unit === "kt") warnings.push({ line: 0, code: "unit_kt" });
  const noWind = dedup.filter((r) => r.windMs == null).length;
  if (noWind) warnings.push({ line: 0, code: "no_wind", n: noWind });
  const noRadius = dedup.filter((r) => r.radiusKm == null).length;
  if (dedup.length && noRadius === dedup.length) warnings.push({ line: 0, code: "no_radius", n: noRadius });

  return { rows: dedup, errors, warnings, delimiter: delim, unit, header: roles };
}

/* ── 등급 ──────────────────────────────────────────────────────────────── */

/** 기상청 풍속 등급(2020 개편) — m/s. */
export const CLASSES = [
  { key: "td", min: -Infinity, color: "#5d6b7a" },
  { key: "ts", min: 17, color: "#157d78" },
  { key: "sts", min: 25, color: "#8a6a0b" },
  { key: "ty", min: 33, color: "#b4530f" },
  { key: "sty", min: 44, color: "#a52a1c" },
  { key: "super", min: 54, color: "#6b2f8f" },
];

export function classify(windMs) {
  if (windMs == null || !Number.isFinite(windMs)) return { key: "na", color: "#8b8478" };
  let out = CLASSES[0];
  for (const c of CLASSES) if (windMs >= c.min) out = c;
  return out;
}

/* ── 분석 ──────────────────────────────────────────────────────────────── */

export function interpolate(rows, stepMin = 30) {
  if (!rows.length) return [];
  if (rows.length === 1) return [{ ...rows[0], interp: false }];
  const step = Math.max(1, Math.round(stepMin));
  const out = [{ time: rows[0].time, lat: rows[0].lat, lon: rows[0].lon, windMs: rows[0].windMs, interp: false }];
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i];
    const span = b.time - a.time;
    const n = Math.floor(span / step);
    for (let k = 1; k < n + 1; k++) {
      const t = a.time + k * step;
      if (t >= b.time) break;
      const f = (t - a.time) / span;
      out.push({
        time: t,
        lat: a.lat + (b.lat - a.lat) * f,
        lon: a.lon + (b.lon - a.lon) * f,
        windMs: a.windMs != null && b.windMs != null ? a.windMs + (b.windMs - a.windMs) * f : null,
        interp: true,
      });
    }
    out.push({ time: b.time, lat: b.lat, lon: b.lon, windMs: b.windMs, interp: false });
  }
  return out;
}

export const DEFAULT_POINTS = [
  { key: "seoul", ko: "서울", en: "Seoul", lat: 37.5665, lon: 126.978 },
  { key: "busan", ko: "부산", en: "Busan", lat: 35.1796, lon: 129.075 },
  { key: "jeju", ko: "제주", en: "Jeju", lat: 33.4996, lon: 126.5312 },
  { key: "mokpo", ko: "목포", en: "Mokpo", lat: 34.8118, lon: 126.3922 },
  { key: "gangneung", ko: "강릉", en: "Gangneung", lat: 37.7519, lon: 128.876 },
  { key: "sejong", ko: "세종", en: "Sejong", lat: 36.48, lon: 127.289 },
  { key: "daegu", ko: "대구", en: "Daegu", lat: 35.8714, lon: 128.6014 },
  { key: "yeosu", ko: "여수", en: "Yeosu", lat: 34.7604, lon: 127.6622 },
  { key: "incheon", ko: "인천", en: "Incheon", lat: 37.4563, lon: 126.7052 },
  { key: "ulsan", ko: "울산", en: "Ulsan", lat: 35.5384, lon: 129.3114 },
  { key: "pohang", ko: "포항", en: "Pohang", lat: 36.019, lon: 129.3435 },
  { key: "changwon", ko: "창원", en: "Changwon", lat: 35.2278, lon: 128.6811 },
];

export const DEFAULT_THRESHOLDS = [100, 200, 300, 500];

export function analyzeTrack(rows, opts = {}) {
  const point = opts.point || { lat: 37.5665, lon: 126.978, ko: "서울", en: "Seoul" };
  const stepMin = opts.stepMin || 30;
  const thresholds = opts.thresholds || DEFAULT_THRESHOLDS;
  const lang = opts.lang || "ko";

  const fixes = rows.map((r, i) => {
    const prev = rows[i - 1];
    const next = rows[i + 1];
    const seg = prev ? haversineKm(prev, r) : null;
    const dtH = prev ? (r.time - prev.time) / 60 : null;
    return {
      ...r,
      idx: i,
      distKm: haversineKm(point, r),
      moveKm: next ? haversineKm(r, next) : seg,
      speedKmh: prev && dtH ? seg / dtH : null,
      heading: prev ? bearingDeg(prev, r) : next ? bearingDeg(r, next) : null,
      trend: prev && next
        ? haversineKm(point, next) > haversineKm(point, prev) ? "recede" : "approach"
        : null,
    };
  });

  let distanceKm = 0;
  for (let i = 1; i < rows.length; i++) distanceKm += haversineKm(rows[i - 1], rows[i]);

  const hours = rows.length ? (rows[rows.length - 1].time - rows[0].time) / 60 : 0;

  let peak = null;
  let low = null;
  for (const f of fixes) {
    if (f.windMs != null && (!peak || f.windMs > peak.windMs)) peak = f;
    if (f.pressure != null && (!low || f.pressure < low.pressure)) low = f;
  }

  const series = interpolate(rows, stepMin).map((p) => ({ ...p, distKm: haversineKm(point, p) }));
  let closest = null;
  for (const p of series) if (!closest || p.distKm < closest.distKm) closest = p;

  // 최근접 시각 앞뒤가 아니라 표의 처음·끝과 최근접점을 비교한다 — 최근접점에서는 기울기가
  // 정의상 0이라, 기울기로 재면 늘 「병행」이 나온다.
  let moving = "near";
  if (series.length >= 2) {
    const firstD = series[0].distKm;
    const lastD = series[series.length - 1].distKm;
    const minD = closest.distKm;
    if (firstD - minD > 20 && lastD - minD > 20) moving = "pass";
    else if (lastD - minD < 5 && firstD > lastD) moving = "approach";
    else if (firstD - minD < 5 && lastD > firstD) moving = "recede";
  }

  const entries = thresholds.map((th) => {
    const first = series.find((p) => p.distKm <= th);
    const last = [...series].reverse().find((p) => p.distKm <= th);
    return { km: th, enter: first ? first.time : null, exit: last ? last.time : null };
  });

  const bearingFromPoint = closest ? bearingDeg(point, closest) : null;

  const diffs = [];
  for (let i = 2; i < series.length; i++) {
    diffs.push(Math.abs(series[i].distKm - series[i - 2].distKm));
  }
  const wobble = diffs.length ? diffs.reduce((s, v) => s + v, 0) / diffs.length : 0;

  return {
    point,
    stepMin,
    thresholds,
    fixes,
    series,
    hours,
    distanceKm,
    meanSpeedKmh: hours ? distanceKm / hours : null,
    peak,
    low,
    closest,
    moving,
    bearingFromPoint,
    entries,
    wobble,
    counts: {
      fixes: rows.length,
      interp: series.length,
      classes: CLASSES.reduce((acc, c) => { acc[c.key] = fixes.filter((f) => classify(f.windMs).key === c.key).length; return acc; }, {}),
    },
    lang,
  };
}

/* ── 차트 좌표 ─────────────────────────────────────────────────────────── */

export const REGION = { lon0: 104, lon1: 161, lat0: 0, lat1: 51 };

/** 경로를 담는 상자를 만든다. 상자 가로/세로는 화면 비율(aspect)에 맞춰 늘려, 지도가 여백을 남기지 않게 한다. */
export function projectBounds(rows, pad = 2, minSpan = 10, aspect = 1.385) {
  let lon0 = 118, lon1 = 140, lat0 = 22, lat1 = 40;
  if (rows.length) {
    const lons = rows.map((r) => r.lon);
    const lats = rows.map((r) => r.lat);
    lon0 = Math.min(...lons); lon1 = Math.max(...lons);
    lat0 = Math.min(...lats); lat1 = Math.max(...lats);
  }
  let cLon = (lon0 + lon1) / 2, cLat = (lat0 + lat1) / 2;
  let lonSpan = Math.max(minSpan, (lon1 - lon0) + pad * 2);
  let latSpan = Math.max(minSpan * 0.7, (lat1 - lat0) + pad * 2);

  const cosC = Math.cos(cLat * RAD);
  if ((lonSpan * cosC) / latSpan < aspect) lonSpan = (latSpan * aspect) / cosC;
  else latSpan = (lonSpan * cosC) / aspect;

  const maxLon = REGION.lon1 - REGION.lon0;
  const maxLat = REGION.lat1 - REGION.lat0;
  if (lonSpan > maxLon) { lonSpan = maxLon; latSpan = Math.min(maxLat, (lonSpan * cosC) / aspect); }
  if (latSpan > maxLat) { latSpan = maxLat; lonSpan = Math.min(maxLon, (latSpan * aspect) / cosC); }

  cLon = Math.min(REGION.lon1 - lonSpan / 2, Math.max(REGION.lon0 + lonSpan / 2, cLon));
  cLat = Math.min(REGION.lat1 - latSpan / 2, Math.max(REGION.lat0 + latSpan / 2, cLat));
  return {
    lon0: cLon - lonSpan / 2, lon1: cLon + lonSpan / 2,
    lat0: cLat - latSpan / 2, lat1: cLat + latSpan / 2,
  };
}

export function makeProjection(bounds, width, height) {
  const { lon0, lon1, lat0, lat1 } = bounds;
  const latMid = (lat0 + lat1) / 2;
  const kx = Math.cos(latMid * RAD);
  const gw = (lon1 - lon0) * kx;
  const gh = lat1 - lat0;
  const scale = Math.min(width / gw, height / gh);
  const ox = (width - gw * scale) / 2;
  const oy = (height - gh * scale) / 2;
  return {
    x: (lon) => ox + (lon - lon0) * kx * scale,
    y: (lat) => oy + (lat1 - lat) * scale,
    scale,
  };
}

/* ── 보고서 문장 재료 ──────────────────────────────────────────────────── */

/** 문장은 앱이 언어별로 조립한다 — 엔진은 숫자와 조건만 넘긴다. */
export function findings(res, opts = {}) {
  const out = [];
  if (opts.sample) out.push({ code: "sample" });
  if (!res.fixes.length) return out;
  const first = res.fixes[0], last = res.fixes[res.fixes.length - 1];
  out.push({ code: "points", n: res.fixes.length, start: first.time, end: last.time, hours: Math.round(res.hours) });
  out.push({ code: "distance", km: Math.round(res.distanceKm), mean: res.meanSpeedKmh == null ? null : round1(res.meanSpeedKmh) });
  if (res.peak) {
    out.push({ code: "peak", wind: round1(res.peak.windMs), cls: classify(res.peak.windMs).key, time: res.peak.time });
  } else {
    out.push({ code: "no_wind" });
  }
  if (res.low) out.push({ code: "pressure", hPa: res.low.pressure, time: res.low.time });
  if (res.closest) {
    out.push({
      code: "closest",
      km: Math.round(res.closest.distKm),
      time: res.closest.time,
      interp: !!res.closest.interp,
      moving: res.moving,
      bearing: Math.round(res.bearingFromPoint),
    });
  }
  const entered = res.entries.filter((e) => e.enter != null);
  for (const e of entered) out.push({ code: "threshold", km: e.km, time: e.enter, exit: e.exit });
  const smallest = res.thresholds[0];
  if (!entered.some((e) => e.km === smallest)) out.push({ code: "no_threshold", km: smallest });
  out.push({ code: "method", step: res.stepMin });
  return out;
}

function round1(v) {
  return Math.round(Number(v) * 10) / 10;
}

/* ── 표·내보내기 ──────────────────────────────────────────────────────── */

export function toCSV(res, labels = {}) {
  const head = [
    labels.time || "time", labels.lat || "lat", labels.lon || "lon",
    labels.wind || "wind_ms", labels.class || "class", labels.pressure || "hPa",
    labels.radius || "radius_km", labels.dist || "dist_km", labels.speed || "speed_kmh", labels.heading || "heading",
  ];
  const lines = [head.join(",")];
  const cls = labels.classOf || ((k) => k);
  for (const f of res.fixes) {
    lines.push([
      fmtTime(f.time), f.lat.toFixed(2), f.lon.toFixed(2),
      f.windMs == null ? "" : f.windMs.toFixed(1), cls(classify(f.windMs).key),
      f.pressure == null ? "" : f.pressure, f.radiusKm == null ? "" : f.radiusKm,
      f.distKm.toFixed(0), f.speedKmh == null ? "" : f.speedKmh.toFixed(1),
      f.heading == null ? "" : f.heading.toFixed(0),
    ].join(","));
  }
  return lines.join("\n") + "\n";
}

export function toMarkdown(res, sentences, labels = {}) {
  const rows = res.fixes.map((f) => {
    const c = classify(f.windMs).key;
    return `| ${fmtTime(f.time)} | ${f.lat.toFixed(2)} | ${f.lon.toFixed(2)} | ${f.windMs == null ? "—" : f.windMs.toFixed(1)} | ${(labels.classOf && labels.classOf(c)) || c} | ${f.distKm.toFixed(0)} |`;
  });
  const head = `| ${labels.time || "시각"} | ${labels.lat || "위도"} | ${labels.lon || "경도"} | ${labels.wind || "풍속 m/s"} | ${labels.class || "등급"} | ${labels.dist || "거리 km"} |`;
  return [
    `# ${labels.title || "Typhoon track"}`,
    "",
    ...sentences.map((s, i) => `${i + 1}. ${s}`),
    "",
    head,
    "| --- | --- | --- | --- | --- | --- |",
    ...rows,
    "",
  ].join("\n");
}
