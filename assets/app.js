/*!
 * app.js — Typhoon Desk 화면. 계산은 track.js, 이 파일은 입력·그리기·내보내기만 한다.
 */
import {
  parseTrack, analyzeTrack, classify, fmtTime, fmtDay, findings, toCSV, toMarkdown,
  projectBounds, makeProjection, DEFAULT_POINTS, DEFAULT_THRESHOLDS, CLASSES,
} from "./track.js";
import { LAND, COAST, CITIES } from "./geo.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const LANG = () => (document.documentElement.lang === "en" ? "en" : "ko");
const KO = LANG() === "ko";

const CLASS_LABEL = {
  ko: { na: "미상", td: "열대저압부", ts: "열대폭풍", sts: "강한 열대폭풍", ty: "태풍", sty: "강한 태풍", super: "초강력 태풍" },
  en: { na: "unknown", td: "tropical depression", ts: "tropical storm", sts: "severe tropical storm", ty: "typhoon", sty: "strong typhoon", super: "super typhoon" },
};

/* 표 안에서는 좁은 폭에 맞춘 짧은 이름을 쓴다(범례·문장은 정식 이름). */
const CLASS_SHORT = {
  ko: { na: "미상", td: "저압부", ts: "폭풍", sts: "강한폭풍", ty: "태풍", sty: "강한태풍", super: "초강력" },
  en: { na: "n/a", td: "TD", ts: "TS", sts: "STS", ty: "TY", sty: "STY", super: "Super" },
};

const TX = {
  ko: {
    status: (n, e, w) => `${n}개 지점 · 오류 ${e} · 경고 ${w}`,
    statusEmpty: "표를 기다리는 중입니다.",
    errTime: (line) => `${line}행 — 시각을 읽지 못했습니다.`,
    errCoord: (line) => `${line}행 — 위도·경도를 읽지 못했습니다.`,
    errEmpty: "읽을 행이 없습니다.",
    warnDup: (line) => `${line}행 — 같은 시각이 앞 행과 겹쳐 뒤 행을 버렸습니다.`,
    warnGap: (h) => `관측 간격이 ${h}시간인 구간이 있습니다 — 그 사이 보간은 길게 늘어납니다.`,
    warnKt: "풍속을 kt로 읽어 m/s로 환산했습니다(1kt=0.514m/s).",
    warnNoWind: (n) => `풍속이 빈 지점 ${n}개 — 등급·곡선에서 끊깁니다.`,
    warnNoRadius: "강풍반경이 없어 원을 그리지 않았습니다.",
    mapNote: (a, b, n) => `${a}–${b} · 지점 ${n}개`,
    tableNote: (n) => `${n}행`,
    windNote: (m) => `최대 ${m} m/s`,
    distNote: (km) => `가로 점선은 ${km}km 반경입니다.`,
    closestRow: "최근접",
    legendTrack: "경로",
    legendRing: "강풍반경(입력값)",
    legendPoint: (name) => `지점 — ${name}`,
    legendClosest: "최근접 지점",
    statePass: "스쳐 지나감",
    stateApproach: "아직 접근 중",
    stateRecede: "이미 멀어짐",
    stateNear: "가까이 머묾",
    none: "—",
    enter399: "표 끝까지",
    stay: (h) => `${h}시간`,
    enterLabel: "진입",
    exitLabel: "벗어남",
    keep: "보간",
    sentences: {
      sample: '표본은 <b>합성</b> 자료입니다 — 실제 태풍 기록이 아닙니다.',
      points: (p) => `<b>${p.n}</b>개 지점, ${fmtTime(p.start)}부터 ${fmtTime(p.end)}까지 <b>${p.hours}시간</b>입니다.`,
      distance: (p) => `이동 거리는 <b>${num(p.km)}km</b>, 평균 이동 속도는 <b>${p.mean}km/h</b>입니다.`,
      peak: (p) => `최대 풍속은 <b>${p.wind} m/s</b>(${CLASS_LABEL.ko[p.cls]})로 ${fmtTime(p.time)}에 기록됐습니다.`,
      noWind: "풍속이 비어 있어 강도 등급을 계산하지 못했습니다.",
      pressure: (p) => `최저 중심기압은 <b>${num(p.hPa)} hPa</b>(${fmtTime(p.time)})입니다.`,
      closest: (p) => `${p.place} 기준 가장 가까운 때는 <b>${fmtTime(p.time)}</b>${p.interp ? "(보간)" : ""}이고, 그때 거리는 <b>${num(p.km)}km</b>입니다. ${{
        pass: "경로는 그 지점을 스쳐 지나갔습니다", approach: "경로는 아직 가까워지는 중이며 표의 끝이 가장 가까운 때입니다",
        recede: "경로는 이미 멀어지는 중이며 표의 처음이 가장 가까운 때입니다", near: "경로가 가까운 거리를 유지합니다",
      }[p.moving]}(방위 ${p.bearing}°).`,
      threshold: (p) => `${p.km}km 원에 처음 든 때는 <b>${fmtTime(p.time)}</b>이고, ${p.exitEnd ? "<b>표 끝까지</b> 머물렀습니다" : `${fmtTime(p.exit)}에 벗어났습니다`}.`,
      noThreshold: (p) => `<b>${p.km}km</b> 원에는 들어오지 않았습니다.`,
      method: (p) => `거리는 대권거리로, 지점 사이는 <b>${p.step}분</b> 간격 직선 보간으로 계산했습니다. 예보가 아닙니다.`,
    },
    copied: "문장을 복사했습니다.",
    copyFail: "복사하지 못했습니다 — 문장을 직접 선택해 주세요.",
    printed: "인쇄 창을 열었습니다.",
    loaded: "표본을 열었습니다(합성 자료).",
    cleared: "표를 비웠습니다.",
    parsed: "표를 읽었습니다.",
    fileFail: "파일을 읽지 못했습니다.",
    noRows: "지점이 2개 미만이면 경로를 그릴 수 없습니다 — 표를 확인하세요.",
    classOf: (k) => CLASS_LABEL.ko[k] || k,
    placeholder: "일시,위도,경도,최대풍속(m/s),중심기압(hPa),강풍반경(km)\n2026-08-23 00:00,19.8,132.4,18,1000,180",
    title: "Typhoon Desk — 태풍 경로",
    timeHead: "시각", latHead: "위도", lonHead: "경도", windHead: "풍속 m/s", classHead: "등급",
    pressureHead: "기압", radiusHead: "반경 km", distHead: "거리 km", speedHead: "속도 km/h", headingHead: "방위",
  },
  en: {
    status: (n, e, w) => `${n} fixes · ${e} error(s) · ${w} warning(s)`,
    statusEmpty: "Waiting for a table.",
    errTime: (line) => `Line ${line} — time not readable.`,
    errCoord: (line) => `Line ${line} — latitude/longitude not readable.`,
    errEmpty: "No rows to read.",
    warnDup: (line) => `Line ${line} — duplicate time; the later row was dropped.`,
    warnGap: (h) => `One gap is ${h} hours wide — interpolation stretches across it.`,
    warnKt: "Wind was read in kt and converted to m/s (1kt = 0.514m/s).",
    warnNoWind: (n) => `${n} fixes have no wind — the class and curve break there.`,
    warnNoRadius: "No wind radii were given, so no rings were drawn.",
    mapNote: (a, b, n) => `${a}–${b} · ${n} fixes`,
    tableNote: (n) => `${n} rows`,
    windNote: (m) => `max ${m} m/s`,
    distNote: (km) => `Dashed lines mark the ${km} km ring.`,
    closestRow: "closest",
    legendTrack: "Track",
    legendRing: "Wind radius (given)",
    legendPoint: (name) => `Point — ${name}`,
    legendClosest: "Closest approach",
    statePass: "passes by",
    stateApproach: "still closing in",
    stateRecede: "already moving away",
    stateNear: "stays close",
    none: "—",
    enter399: "to the end of the table",
    stay: (h) => `${h} h`,
    enterLabel: "enters",
    exitLabel: "leaves",
    keep: "interpolated",
    sentences: {
      sample: "The sample is <b>synthetic</b> — not a real typhoon record.",
      points: (p) => `<b>${p.n}</b> fixes from ${fmtTime(p.start)} to ${fmtTime(p.end)} — <b>${p.hours} hours</b>.`,
      distance: (p) => `Track length is <b>${num(p.km)} km</b>; mean forward speed <b>${p.mean} km/h</b>.`,
      peak: (p) => `Peak wind is <b>${p.wind} m/s</b> (${CLASS_LABEL.en[p.cls]}) at ${fmtTime(p.time)}.`,
      noWind: "Wind is empty, so no intensity class was computed.",
      pressure: (p) => `Lowest central pressure is <b>${num(p.hPa)} hPa</b> (${fmtTime(p.time)}).`,
      closest: (p) => `For ${p.place}, the closest moment is <b>${fmtTime(p.time)}</b>${p.interp ? " (interpolated)" : ""} at <b>${num(p.km)} km</b>. ${{
        pass: "The track passes the point", approach: "The track is still closing in and the table ends at its closest",
        recede: "The track is already moving away and the table starts at its closest", near: "The track keeps its distance",
      }[p.moving]} (bearing ${p.bearing}°).`,
      threshold: (p) => `It first entered the ${p.km} km ring at <b>${fmtTime(p.time)}</b> and ${p.exitEnd ? "stayed <b>to the end of the table</b>" : `left at ${fmtTime(p.exit)}`}.`,
      noThreshold: (p) => `It never entered the <b>${p.km} km</b> ring.`,
      method: (p) => `Distances are great-circle; between fixes the track is linearly interpolated at <b>${p.step}-minute</b> steps. Not a forecast.`,
    },
    copied: "Sentences copied.",
    copyFail: "Copy failed — please select the text yourself.",
    printed: "Print dialog opened.",
    loaded: "Sample loaded (synthetic).",
    cleared: "Table cleared.",
    parsed: "Table read.",
    fileFail: "Could not read that file.",
    noRows: "Fewer than two fixes — a track needs at least two rows.",
    classOf: (k) => CLASS_LABEL.en[k] || k,
    placeholder: "time,lat,lon,wind (m/s),pressure (hPa),radius (km)\n2026-08-23 00:00,19.8,132.4,18,1000,180",
    title: "Typhoon Desk — track",
    timeHead: "Time", latHead: "Lat", lonHead: "Lon", windHead: "Wind m/s", classHead: "Class",
    pressureHead: "hPa", radiusHead: "Radius km", distHead: "Distance km", speedHead: "Speed km/h", headingHead: "Bearing",
  },
};
const t = TX[KO ? "ko" : "en"];

let state = { rows: [], res: null, point: DEFAULT_POINTS[0], step: 30, sample: false, errors: [], warnings: [] };

const num = (v) => (v == null || Number.isNaN(Number(v)) ? "—" : Number(v).toLocaleString("en-US"));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ── 입력 ──────────────────────────────────────────────────────────── */

async function loadSample(announce = true) {
  const file = KO ? "data/sample-hanul-ko.csv" : "data/sample-hanul-en.csv";
  try {
    const res = await fetch(file, { cache: "no-cache" });
    const text = await res.text();
    $("#track-text").value = text.trim();
    state.sample = true;
    run(false);
    if (announce) setStatus(t.loaded, "ok");
  } catch (e) {
    setStatus(t.fileFail, "warn");
  }
}

function run(announce = true) {
  const text = $("#track-text").value;
  const parsed = parseTrack(text);
  state.errors = parsed.errors;
  state.warnings = parsed.warnings;
  state.rows = parsed.rows;
  renderFlags();
  if (parsed.rows.length < 1) {
    state.res = null;
    renderEmpty();
    setStatus(t.statusEmpty, "warn");
    return;
  }
  if (parsed.rows.length < 2) setStatus(t.noRows, "warn");
  state.res = analyzeTrack(parsed.rows, { point: state.point, stepMin: state.step, thresholds: DEFAULT_THRESHOLDS });
  renderAll();
  setStatus(t.status(parsed.rows.length, parsed.errors.length, parsed.warnings.length), parsed.errors.length ? "warn" : "ok");
  if (announce && !parsed.errors.length) setStatus(t.parsed, "ok");
}

function setStatus(msg, kind) {
  const el = $("#input-status");
  el.textContent = msg;
  el.dataset.kind = kind || "";
}

function renderFlags() {
  const e = $("#parse-errors");
  const w = $("#parse-warnings");
  e.innerHTML = state.errors.slice(0, 6).map((x) => {
    const msg = x.code === "time" ? t.errTime(x.line) : x.code === "coord" ? t.errCoord(x.line) : t.errEmpty;
    return `<li><b>오류</b><span>${esc(msg)}</span></li>`;
  }).join("");
  w.innerHTML = state.warnings.slice(0, 6).map((x) => {
    const msg = x.code === "duplicate" ? t.warnDup(x.line) : x.code === "gap" ? t.warnGap(x.hours)
      : x.code === "unit_kt" ? t.warnKt : x.code === "no_wind" ? t.warnNoWind(x.n) : t.warnNoRadius;
    return `<li><b>주의</b><span>${esc(msg)}</span></li>`;
  }).join("");
}

/* ── 그리기: 지도 ──────────────────────────────────────────────────── */

function renderMap(res) {
  const svg = $("#map");
  const W = 720, H = 520;
  const rows = res.fixes;
  const b = projectBounds(rows, 2.5, 12, (W - 36) / (H - 40));
  const p = makeProjection(b, W - 36, H - 40);
  const ox = 18, oy = 18;
  const X = (lon) => ox + p.x(lon);
  const Y = (lat) => oy + p.y(lat);
  const parts = [];
  parts.push(`<title>${esc(t.title)}</title>`);
  parts.push(`<rect class="sea" x="0" y="0" width="${W}" height="${H}"/>`);

  // 모눈(5도)
  const g0 = Math.ceil(b.lon0 / 5) * 5, g1 = Math.floor(b.lon1 / 5) * 5;
  const h0 = Math.ceil(b.lat0 / 5) * 5, h1 = Math.floor(b.lat1 / 5) * 5;
  const grid = [];
  for (let lon = g0; lon <= g1; lon += 5) {
    grid.push(`<line class="grid-line" x1="${X(lon).toFixed(1)}" y1="${Y(b.lat1).toFixed(1)}" x2="${X(lon).toFixed(1)}" y2="${Y(b.lat0).toFixed(1)}"/>`);
    grid.push(`<text class="axis-text" x="${X(lon).toFixed(1)}" y="${(H - 6).toFixed(1)}" text-anchor="middle">${lon}°E</text>`);
  }
  for (let lat = h0; lat <= h1; lat += 5) {
    grid.push(`<line class="grid-line" x1="${X(b.lon0).toFixed(1)}" y1="${Y(lat).toFixed(1)}" x2="${X(b.lon1).toFixed(1)}" y2="${Y(lat).toFixed(1)}"/>`);
    grid.push(`<text class="axis-text" x="4" y="${(Y(lat) - 3).toFixed(1)}">${lat}°N</text>`);
  }
  parts.push(`<g>${grid.join("")}</g>`);

  // 육지·해안
  const landPath = LAND.map((ring) => "M" + ring.map(([lo, la]) => `${X(lo).toFixed(1)} ${Y(la).toFixed(1)}`).join("L") + "Z").join(" ");
  parts.push(`<path class="land" d="${landPath}"/>`);
  const coastPath = COAST.map((line) => "M" + line.map(([lo, la]) => `${X(lo).toFixed(1)} ${Y(la).toFixed(1)}`).join("L")).join(" ");
  parts.push(`<path class="coast" d="${coastPath}"/>`);

  // 도시
  const near = (lo, la) => Math.abs(lo - res.point.lon) < 0.55 && Math.abs(la - res.point.lat) < 0.4;
  const picked = [];
  for (const c of CITIES) {
    const [, , lo, la] = c;
    if (lo <= b.lon0 || lo >= b.lon1 || la <= b.lat0 || la >= b.lat1) continue;
    if (near(lo, la)) continue;                                  // 지점 표시와 겹치는 도시 이름은 생략
    if (picked.some(([, , olo, ola]) => Math.abs(olo - lo) < 1.5 && Math.abs(ola - la) < 1.0)) continue;
    picked.push(c);
  }
  const cityEls = picked.map(([ko, en, lo, la]) => {
    const name = KO ? ko : en;
    const left = X(lo) > W * 0.72;
    return `<circle class="city-dot" cx="${X(lo).toFixed(1)}" cy="${Y(la).toFixed(1)}" r="1.8"/>`
      + `<text class="label" x="${(X(lo) + (left ? -5 : 5)).toFixed(1)}" y="${(Y(la) + 3.2).toFixed(1)}" text-anchor="${left ? "end" : "start"}">${esc(name)}</text>`;
  });
  parts.push(`<g>${cityEls.join("")}</g>`);

  // 강풍반경
  const kmPerDeg = 111.32;
  const rings = res.fixes.filter((f) => f.radiusKm).map((f) => {
    const r = (f.radiusKm / kmPerDeg) * p.scale;
    return `<circle class="ring" cx="${X(f.lon).toFixed(1)}" cy="${Y(f.lat).toFixed(1)}" r="${r.toFixed(1)}" stroke="${classify(f.windMs).color}"/>`;
  });
  parts.push(`<g>${rings.join("")}</g>`);

  // 경로
  const line = res.fixes.map((f, i) => `${i ? "L" : "M"}${X(f.lon).toFixed(1)} ${Y(f.lat).toFixed(1)}`).join("");
  parts.push(`<path class="track-line" d="${line}"/>`);

  // 지점
  const px = X(res.point.lon), py = Y(res.point.lat);
  parts.push(`<g><circle class="point-mark" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="6"/>`
    + `<line x1="${(px - 9).toFixed(1)}" y1="${py.toFixed(1)}" x2="${(px + 9).toFixed(1)}" y2="${py.toFixed(1)}" stroke="#17202c" stroke-width="1.6"/>`
    + `<line x1="${px.toFixed(1)}" y1="${(py - 9).toFixed(1)}" x2="${px.toFixed(1)}" y2="${(py + 9).toFixed(1)}" stroke="#17202c" stroke-width="1.6"/>`
    + `<text class="label" x="${(px + 11).toFixed(1)}" y="${(py - 7).toFixed(1)}">${esc(KO ? res.point.ko || "지점" : res.point.en || "point")}</text></g>`);

  // 관측점
  const dots = res.fixes.map((f) => `<circle class="fix-dot" cx="${X(f.lon).toFixed(1)}" cy="${Y(f.lat).toFixed(1)}" r="${f === res.peak ? 6 : 4.3}" fill="${classify(f.windMs).color}"><title>${fmtTime(f.time)} · ${f.windMs == null ? "—" : f.windMs + " m/s"}</title></circle>`);
  parts.push(`<g>${dots.join("")}</g>`);

  // 최근접
  if (res.closest) {
    const cx = X(res.closest.lon), cy = Y(res.closest.lat);
    parts.push(`<g><circle class="closest-mark" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="12"/>`
      + `<line x1="${(cx + 9).toFixed(1)}" y1="${(cy + 9).toFixed(1)}" x2="${(cx + 20).toFixed(1)}" y2="${(cy + 20).toFixed(1)}" stroke="#a8410f" stroke-width="1"/>`
      + `<text class="label label--signal" x="${(cx + 22).toFixed(1)}" y="${(cy + 27).toFixed(1)}">${esc(KO ? "최근접" : "closest")} ${Math.round(res.closest.distKm)}km</text></g>`);
  }

  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.innerHTML = parts.join("");
  $("#map-note").textContent = t.mapNote(`${b.lon0.toFixed(0)}E`, `${b.lon1.toFixed(0)}E`, res.fixes.length);

  $("#legend").innerHTML = [
    `<li><i class="line" style="background:#1c3247"></i>${esc(t.legendTrack)}</li>`,
    `<li><i class="ring"></i>${esc(t.legendRing)}</li>`,
    `<li><i style="background:#17202c"></i>${esc(t.legendPoint(KO ? res.point.ko : res.point.en))}</li>`,
    `<li><i style="background:#a8410f;border-radius:0;width:14px;height:2px"></i>${esc(t.legendClosest)}</li>`,
  ].join("");
}

/* ── 그리기: 표·지표 ────────────────────────────────────────────────── */

function renderTable(res) {
  const body = $("#track-table tbody");
  const closestTime = res.closest ? res.closest.time : null;
  body.innerHTML = res.fixes.map((f) => {
    const c = classify(f.windMs);
    const isClosest = closestTime != null && Math.abs(f.time - closestTime) < 1;
    return `<tr class="${isClosest ? "is-closest" : ""}">
      <td>${fmtTime(f.time)}</td>
      <td>${f.lat.toFixed(1)}</td>
      <td>${f.lon.toFixed(1)}</td>
      <td>${f.windMs == null ? "—" : f.windMs.toFixed(1)}</td>
      <td><span class="dot" style="background:${c.color}"></span>${esc(CLASS_SHORT[KO ? "ko" : "en"][c.key])}</td>
      <td>${f.pressure == null ? "—" : f.pressure}</td>
      <td>${Math.round(f.distKm)}</td>
    </tr>`;
  }).join("");
  $("#table-note").textContent = t.tableNote(res.fixes.length);
}

function renderKpis(res) {
  const c = res.closest;
  $("#kpi-closest-km").textContent = c ? Math.round(c.distKm) : "—";
  $("#kpi-closest-time").textContent = c ? fmtTime(c.time) : "—";
  const e300 = res.entries.find((e) => e.km === 300);
  $("#kpi-enter").textContent = e300 && e300.enter != null ? fmtTime(e300.enter) : "—";
  const st = { pass: t.statePass, approach: t.stateApproach, recede: t.stateRecede, near: t.stateNear }[res.moving] || "—";
  $("#kpi-state").textContent = c ? st : "—";

  $("#kpi-peak").textContent = res.peak ? res.peak.windMs.toFixed(0) : "—";
  $("#kpi-class").textContent = res.peak ? t.classOf(classify(res.peak.windMs).key) : "—";
  $("#kpi-pressure").textContent = res.low ? num(res.low.pressure) : "—";
  $("#kpi-distance").textContent = num(Math.round(res.distanceKm));
}

/* ── 차트 ──────────────────────────────────────────────────────────── */

function timeScale(res, W, padL, padR) {
  const t0 = res.fixes[0].time, t1 = res.fixes[res.fixes.length - 1].time;
  const span = Math.max(1, t1 - t0);
  return { x: (tm) => padL + ((tm - t0) / span) * (W - padL - padR), t0, t1 };
}

/* 가로축 눈금은 날짜 경계(00:00)에 맞춘다 — 같은 날짜가 두 번 찍히지 않게. */
function ticks(res) {
  const t0 = res.fixes[0].time, t1 = res.fixes[res.fixes.length - 1].time;
  const day = 1440;
  const first = Math.ceil(t0 / day) * day;
  const out = [];
  for (let tm = first; tm <= t1; tm += day) out.push(tm);
  if (out.length < 2) {
    for (let tm = Math.ceil(t0 / 720) * 720; tm <= t1; tm += 720) out.push(tm);
  }
  return out.length ? out : [t0, t1];
}

function tickLabel(tm, spanH) {
  return spanH <= 40 ? `${fmtDay(tm, KO ? "ko" : "en")} ${fmtTime(tm, false)}` : fmtDay(tm, KO ? "ko" : "en");
}

function renderDistChart(res) {
  const W = 720, H = 220, padL = 44, padR = 18, padT = 16, padB = 34;
  const s = timeScale(res, W, padL, padR);
  const maxD = Math.max(...res.series.map((p) => p.distKm), ...res.thresholds);
  const yStep = Math.max(100, Math.ceil(maxD / 4 / 100) * 100);
  const yMax = Math.ceil(maxD / yStep) * yStep;
  const y = (d) => padT + (1 - d / yMax) * (H - padT - padB);
  const pts = res.series.map((p) => `${s.x(p.time).toFixed(1)},${y(p.distKm).toFixed(1)}`);
  const g = [];
  for (let d = 0; d <= yMax; d += yStep) {
    g.push(`<line class="gridline" x1="${padL}" y1="${y(d).toFixed(1)}" x2="${W - padR}" y2="${y(d).toFixed(1)}"/>`);
    g.push(`<text x="${padL - 6}" y="${(y(d) + 3.4).toFixed(1)}" text-anchor="end">${d}</text>`);
  }
  const tks = ticks(res).map((tm) => `<text x="${s.x(tm).toFixed(1)}" y="${H - 12}" text-anchor="middle">${tickLabel(tm, res.hours)}</text>`).join("");
  const thr = res.thresholds.map((d) => `<line class="marker" x1="${padL}" y1="${y(d).toFixed(1)}" x2="${W - padR}" y2="${y(d).toFixed(1)}" opacity="0.45"/>`).join("");
  let mark = "";
  if (res.closest) {
    const cx = s.x(res.closest.time);
    mark = `<line class="marker" x1="${cx.toFixed(1)}" y1="${padT}" x2="${cx.toFixed(1)}" y2="${H - padB}"/>`
      + `<circle cx="${cx.toFixed(1)}" cy="${y(res.closest.distKm).toFixed(1)}" r="4.4" fill="#a8410f"/>`
      + `<text class="marker-text" x="${(cx + 6).toFixed(1)}" y="${(padT + 11).toFixed(1)}">${Math.round(res.closest.distKm)}km</text>`;
  }
  $("#dist-chart").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t.title)}">
    <g>${g.join("")}</g>
    <path class="line-dist" d="M${pts.join("L")}" fill="none"/>
    <line class="axis" x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}"/>
    ${thr}${tks}${mark}
  </svg>`;
  $("#dist-note").textContent = t.distNote(res.thresholds.join(" · "));
}

function renderWindChart(res) {
  const W = 720, H = 250, padL = 44, padR = 64, padT = 16, padB = 34;
  const s = timeScale(res, W, padL, padR);
  const winds = res.fixes.map((f) => f.windMs).filter((v) => v != null);
  const maxW = Math.max(60, Math.ceil(Math.max(...winds, 1) / 10) * 10);
  const y = (w) => padT + (1 - w / maxW) * (H - padT - padB);
  const bands = [
    [17, 25, "ts"], [25, 33, "sts"], [33, 44, "ty"], [44, 54, "sty"], [54, maxW, "super"],
  ].filter(([a, b]) => a < maxW).map(([a, b, k]) => {
    const top = y(Math.min(b, maxW)), bot = y(a);
    return `<rect x="${padL}" y="${top.toFixed(1)}" width="${W - padL - padR}" height="${Math.max(0, bot - top).toFixed(1)}" fill="${classify(a + 0.1).color}" opacity="0.08"/>`
      + `<text class="band-label" x="${W - padR + 6}" y="${(top + 11).toFixed(1)}">${esc(CLASS_LABEL[KO ? "ko" : "en"][k])}</text>`;
  }).join("");
  const g = [];
  for (let w = 0; w <= maxW; w += 10) {
    g.push(`<line class="gridline" x1="${padL}" y1="${y(w).toFixed(1)}" x2="${W - padR}" y2="${y(w).toFixed(1)}"/>`);
    g.push(`<text x="${padL - 6}" y="${(y(w) + 3.4).toFixed(1)}" text-anchor="end">${w}</text>`);
  }
  const tks = ticks(res).map((tm) => `<text x="${s.x(tm).toFixed(1)}" y="${H - 12}" text-anchor="middle">${tickLabel(tm, res.hours)}</text>`).join("");
  // 끊긴 구간은 선을 끊는다
  const segs = [];
  let cur = [];
  for (const f of res.fixes) {
    if (f.windMs == null) { if (cur.length > 1) segs.push(cur); cur = []; continue; }
    cur.push([s.x(f.time), y(f.windMs)]);
  }
  if (cur.length > 1) segs.push(cur);
  const lines = segs.map((sg) => `<path class="line-wind" d="M${sg.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join("L")}" fill="none"/>`).join("");
  const areaPts = res.fixes.filter((f) => f.windMs != null).map((f) => `${s.x(f.time).toFixed(1)},${y(f.windMs).toFixed(1)}`);
  const area = areaPts.length > 1 ? `<path class="area" d="M${areaPts.join("L")}L${areaPts[areaPts.length - 1].split(",")[0]},${(H - padB).toFixed(1)}L${areaPts[0].split(",")[0]},${(H - padB).toFixed(1)}Z"/>` : "";
  const dots = res.fixes.filter((f) => f.windMs != null).map((f) => `<circle class="dot-wind" cx="${s.x(f.time).toFixed(1)}" cy="${y(f.windMs).toFixed(1)}" r="${f === res.peak ? 5 : 3.2}"><title>${fmtTime(f.time)} · ${f.windMs.toFixed(1)} m/s</title></circle>`).join("");
  $("#wind-chart").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t.title)}">
    ${bands}<g>${g.join("")}</g>${area}${lines}${dots}
    <line class="axis" x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}"/>
    ${tks}
  </svg>`;
  $("#wind-note").textContent = res.peak ? t.windNote(res.peak.windMs.toFixed(0)) : "—";
  $("#class-legend").innerHTML = CLASSES.map((c) =>
    `<li><i style="background:${c.color}"></i>${esc(CLASS_LABEL[KO ? "ko" : "en"][c.key])}</li>`
  ).join("");
}

function renderThresholds(res) {
  const body = $("#threshold-table tbody");
  body.innerHTML = res.entries.map((e) => {
    const last = res.fixes[res.fixes.length - 1].time;
    const exitEnd = e.exit != null && e.exit >= last;
    const stay = e.enter != null ? Math.round((e.exit - e.enter) / 60) : null;
    return `<tr>
      <td class="name">${e.km} km</td>
      <td>${e.enter == null ? "—" : fmtTime(e.enter)}</td>
      <td>${e.exit == null ? "—" : exitEnd ? t.enter399 : fmtTime(e.exit)}</td>
      <td>${stay == null ? "—" : t.stay(stay)}</td>
    </tr>`;
  }).join("");
}

function renderReport(res) {
  const raw = findings(res, { sample: state.sample });
  const place = KO ? res.point.ko || "지점" : res.point.en || "the point";
  const last = res.fixes[res.fixes.length - 1].time;
  const list = raw.map((f) => {
    if (f.code === "threshold") {
      return `<li>${t.sentences.threshold({ ...f, exitEnd: f.exit != null && f.exit >= last })}</li>`;
    }
    if (f.code === "closest") return `<li>${t.sentences.closest({ ...f, place })}</li>`;
    const fn = t.sentences[f.code];
    if (typeof fn === "string") return `<li>${fn}</li>`;
    return fn ? `<li>${fn(f)}</li>` : "";
  }).filter(Boolean);
  $("#report-body").innerHTML = list.join("");
  return list;
}

function renderAll() {
  const res = state.res;
  if (!res) return;
  renderMap(res);
  renderTable(res);
  renderKpis(res);
  renderDistChart(res);
  renderWindChart(res);
  renderThresholds(res);
  renderReport(res);
}

function renderEmpty() {
  $("#map").innerHTML = "";
  $("#legend").innerHTML = "";
  $("#track-table tbody").innerHTML = "";
  $("#threshold-table tbody").innerHTML = "";
  $("#wind-chart").innerHTML = "";
  $("#dist-chart").innerHTML = "";
  $("#report-body").innerHTML = "";
  ["kpi-closest-km", "kpi-closest-time", "kpi-enter", "kpi-state", "kpi-peak", "kpi-class", "kpi-pressure", "kpi-distance"]
    .forEach((id) => { $("#" + id).textContent = "—"; });
}

/* ── 지점 ──────────────────────────────────────────────────────────── */

function fillPoints() {
  const sel = $("#point-select");
  sel.innerHTML = DEFAULT_POINTS.map((p) => `<option value="${p.key}">${esc(KO ? p.ko : p.en)} · ${p.lat.toFixed(3)}, ${p.lon.toFixed(3)}</option>`).join("")
    + `<option value="custom">${KO ? "직접 입력" : "Custom"}</option>`;
  sel.value = state.point.key || "seoul";
  $("#point-lat").value = state.point.lat;
  $("#point-lon").value = state.point.lon;
}

function applyPoint(fromSelect) {
  const sel = $("#point-select").value;
  if (sel !== "custom") {
    const p = DEFAULT_POINTS.find((x) => x.key === sel);
    if (p) state.point = p;
  } else {
    const lat = Number($("#point-lat").value), lon = Number($("#point-lon").value);
    if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      state.point = { key: "custom", ko: KO ? "지점" : "point", en: "point", lat, lon };
    }
  }
  $("#point-lat").value = state.point.lat;
  $("#point-lon").value = state.point.lon;
  if (fromSelect !== "init") run(false);
}

/* ── 내보내기 ──────────────────────────────────────────────────────── */

function download(name, text, mime) {
  const blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
}

function reportText() {
  return [...$("#report-body").querySelectorAll("li")].map((li, i) => `${i + 1}. ${li.textContent.trim()}`).join("\n");
}

/* ── 연결 ──────────────────────────────────────────────────────────── */

$("#run-btn").addEventListener("click", () => run(true));
$("#load-sample").addEventListener("click", () => loadSample(true));
$("#sample-again").addEventListener("click", () => loadSample(true));
$("#clear-btn").addEventListener("click", () => {
  $("#track-text").value = "";
  state.sample = false;
  state.rows = [];
  state.res = null;
  renderFlags();
  renderEmpty();
  setStatus(t.cleared, "warn");
});
$("#file-input").addEventListener("change", async (ev) => {
  const f = ev.target.files && ev.target.files[0];
  if (!f) return;
  try {
    const text = await f.text();
    $("#track-text").value = text.trim();
    state.sample = false;
    run(true);
  } catch (e) {
    setStatus(t.fileFail, "warn");
  }
});
$("#step-min").addEventListener("change", (ev) => {
  state.step = Number(ev.target.value) || 30;
  run(false);
});
$("#point-select").addEventListener("change", () => applyPoint("select"));
$("#apply-point").addEventListener("click", () => applyPoint("button"));
["#point-lat", "#point-lon"].forEach((sel) => {
  $(sel).addEventListener("change", () => {
    $("#point-select").value = "custom";
    applyPoint("button");
  });
});
$("#copy-report").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(reportText());
    $("#copy-status").textContent = t.copied;
  } catch (e) {
    $("#copy-status").textContent = t.copyFail;
  }
});
$("#export-md").addEventListener("click", () => {
  if (!state.res) return;
  const md = toMarkdown(state.res, [...$("#report-body").querySelectorAll("li")].map((li) => li.textContent.trim()), {
    time: t.timeHead, lat: t.latHead, lon: t.lonHead, wind: t.windHead, class: t.classHead, dist: t.distHead,
    title: t.title, classOf: t.classOf,
  });
  download("typhoon-track.md", md, "text/markdown;charset=utf-8");
});
$("#export-csv").addEventListener("click", () => {
  if (!state.res) return;
  const csv = toCSV(state.res, {
    time: t.timeHead, lat: t.latHead, lon: t.lonHead, wind: t.windHead, class: t.classHead,
    pressure: t.pressureHead, radius: t.radiusHead, dist: t.distHead, speed: t.speedHead, heading: t.headingHead,
    classOf: t.classOf,
  });
  download("typhoon-track.csv", "\uFEFF" + csv, "text/csv;charset=utf-8");
});
$("#print-report").addEventListener("click", () => {
  window.print();
  $("#copy-status").textContent = t.printed;
});

fillPoints();
$("#track-text").placeholder = t.placeholder;
applyPoint("init");
loadSample(false);
