import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  KT_TO_MS, normLon, haversineKm, bearingDeg, compass16, parseTime, fmtTime, fmtDay,
  detectDelimiter, parseLine, parseTrack, toLat, toLon, classify, interpolate,
  analyzeTrack, projectBounds, makeProjection, findings, toCSV, toMarkdown,
  DEFAULT_POINTS, CLASSES,
} from "../assets/track.js";

const ROOT = path.resolve(__dirname, "..");
const SAMPLE = fs.readFileSync(path.join(ROOT, "data/sample-hanul-ko.csv"), "utf8");
const SAMPLE_EN = fs.readFileSync(path.join(ROOT, "data/sample-hanul-en.csv"), "utf8");

const POINT = { key: "seoul", ko: "서울", en: "Seoul", lat: 37.5665, lon: 126.978 };

describe("geometry", () => {
  it("normalizes longitude into -180..180", () => {
    expect(normLon(233.5)).toBeCloseTo(-126.5, 6);
    expect(normLon(-126.5)).toBeCloseTo(-126.5, 6);
    expect(normLon(359)).toBeCloseTo(-1, 6);
    expect(normLon(0)).toBe(0);
    expect(normLon("abc")).toBeNull();
  });

  it("measures great-circle distance (Seoul–Busan ≈ 325km)", () => {
    const seoul = { lat: 37.5665, lon: 126.978 };
    const busan = { lat: 35.1796, lon: 129.075 };
    const d = haversineKm(seoul, busan);
    expect(d).toBeGreaterThan(320);
    expect(d).toBeLessThan(332);
    expect(haversineKm(seoul, seoul)).toBe(0);
  });

  it("measures bearing and compass names", () => {
    expect(bearingDeg({ lat: 0, lon: 0 }, { lat: 0, lon: 1 })).toBeCloseTo(90, 4);
    expect(bearingDeg({ lat: 0, lon: 0 }, { lat: 1, lon: 0 })).toBeCloseTo(0, 4);
    expect(compass16(0)).toBe("N");
    expect(compass16(90)).toBe("E");
    expect(compass16(225)).toBe("SW");
    expect(compass16(359)).toBe("N");
  });
});

describe("time parsing", () => {
  it("reads the usual notations to the same minute", () => {
    const a = parseTime("2026-08-25 06:00");
    const b = parseTime("2026-08-25T06:00Z");
    const c = parseTime("2026082506");
    const d = parseTime("2026/08/25 6:00");
    expect(a.minutes).toBe(b.minutes);
    expect(a.minutes).toBe(c.minutes);
    expect(a.minutes).toBe(d.minutes);
    expect(fmtTime(a.minutes)).toBe("2026-08-25 06:00");
  });

  it("accepts Korean and short forms", () => {
    expect(parseTime("2026년 8월 25일 06시").minutes).toBe(parseTime("2026-08-25 06:00").minutes);
    expect(parseTime("08-25 06:00").minutes).toBe(parseTime("2026-08-25 06:00").minutes);
  });

  it("rejects impossible dates and empty values", () => {
    expect(parseTime("2026-02-31 00:00")).toBeNull();
    expect(parseTime("2026-13-01 00:00")).toBeNull();
    expect(parseTime("")).toBeNull();
    expect(parseTime("곧")).toBeNull();
  });

  it("formats day labels per language", () => {
    const m = parseTime("2026-08-05 00:00").minutes;
    expect(fmtDay(m, "ko")).toBe("8.05");
    expect(fmtDay(m, "en")).toBe("08/05");
  });
});

describe("reading a table", () => {
  it("detects delimiters", () => {
    expect(detectDelimiter("a,b\n1,2")).toBe(",");
    expect(detectDelimiter("a\tb\n1\t2")).toBe("\t");
    expect(detectDelimiter("a;b\n1;2")).toBe(";");
    expect(detectDelimiter("a|b\n1|2")).toBe("|");
    expect(detectDelimiter("a b\n1 2")).toBe(" ");
  });

  it("keeps quoted delimiters and doubled quotes", () => {
    expect(parseLine('"가,나",3', ",")).toEqual(["가,나", "3"]);
    expect(parseLine('"그는 ""좋다""고 했다",4', ",")).toEqual(['그는 "좋다"고 했다', "4"]);
  });

  it("reads directed coordinates", () => {
    expect(toLat("33.5S")).toBeCloseTo(-33.5, 6);
    expect(toLat("33.5N")).toBeCloseTo(33.5, 6);
    expect(toLat("-33.5")).toBeCloseTo(-33.5, 6);
    expect(toLon("126.5E")).toBeCloseTo(126.5, 6);
    expect(toLon("233.5")).toBeCloseTo(-126.5, 6);
    expect(toLat("91")).toBeNull();
  });

  it("reads the sample: 19 fixes, no errors, no warnings", () => {
    const p = parseTrack(SAMPLE);
    expect(p.errors).toHaveLength(0);
    expect(p.warnings).toHaveLength(0);
    expect(p.rows).toHaveLength(19);
    expect(p.delimiter).toBe(",");
    expect(p.unit).toBe("ms");
    expect(p.rows[0].windMs).toBe(18);
    expect(p.rows[17].pressure).toBeNull();
    expect(p.rows[18].radiusKm).toBeNull();
  });

  it("reads the English sample to the same values", () => {
    const ko = parseTrack(SAMPLE);
    const en = parseTrack(SAMPLE_EN);
    expect(en.rows.length).toBe(ko.rows.length);
    expect(en.rows[9].windMs).toBe(ko.rows[9].windMs);
    expect(en.rows[9].time).toBe(ko.rows[9].time);
  });

  it("converts knots and says so", () => {
    const p = parseTrack("time,lat,lon,wind kt\n2026-08-25 00:00,20,130,90");
    expect(p.unit).toBe("kt");
    expect(p.rows[0].windMs).toBeCloseTo(90 * KT_TO_MS, 3);
    expect(p.warnings.some((w) => w.code === "unit_kt")).toBe(true);
  });

  it("reads a headerless table positionally", () => {
    const p = parseTrack("2026-08-25 00:00,20.5,130.5,25,990,200\n2026-08-25 06:00,21.0,129.8,28,986,210");
    expect(p.rows).toHaveLength(2);
    expect(p.rows[0].lat).toBeCloseTo(20.5, 6);
    expect(p.rows[1].windMs).toBe(28);
  });

  it("sorts by time and drops duplicate times", () => {
    const p = parseTrack("time,lat,lon,wind\n2026-08-25 06:00,21,130,28\n2026-08-25 00:00,20,131,25\n2026-08-25 06:00,22,129,30");
    expect(p.rows).toHaveLength(2);
    expect(p.rows[0].time).toBeLessThan(p.rows[1].time);
    expect(p.rows[1].windMs).toBe(28);
    expect(p.warnings.some((w) => w.code === "duplicate")).toBe(true);
  });

  it("reports unreadable lines with their line number", () => {
    const p = parseTrack("time,lat,lon,wind\n2026-08-25 00:00,20,130,25\n곧,20,130,25\n2026-08-25 06:00,91,130,25");
    expect(p.rows).toHaveLength(1);
    expect(p.errors.map((e) => e.code).sort()).toEqual(["coord", "time"]);
    expect(p.errors[0].line).toBe(3);
  });

  it("warns about a long gap and about missing wind", () => {
    const p = parseTrack("time,lat,lon,wind\n2026-08-25 00:00,20,130,\n2026-08-27 00:00,22,128,");
    expect(p.warnings.some((w) => w.code === "gap" && w.hours === 48)).toBe(true);
    expect(p.warnings.some((w) => w.code === "no_wind" && w.n === 2)).toBe(true);
  });

  it("says when no wind radius exists at all", () => {
    const p = parseTrack("time,lat,lon,wind\n2026-08-25 00:00,20,130,25");
    expect(p.warnings.some((w) => w.code === "no_radius")).toBe(true);
  });

  it("returns an empty result for empty input", () => {
    const p = parseTrack("   \n\n");
    expect(p.rows).toHaveLength(0);
    expect(p.errors.some((e) => e.code === "empty")).toBe(true);
  });
});

describe("intensity classes (KMA 2020)", () => {
  it("maps wind to the six classes", () => {
    expect(classify(null).key).toBe("na");
    expect(classify(10).key).toBe("td");
    expect(classify(16.9).key).toBe("td");
    expect(classify(17).key).toBe("ts");
    expect(classify(24.9).key).toBe("ts");
    expect(classify(25).key).toBe("sts");
    expect(classify(32.9).key).toBe("sts");
    expect(classify(33).key).toBe("ty");
    expect(classify(43.9).key).toBe("ty");
    expect(classify(44).key).toBe("sty");
    expect(classify(53.9).key).toBe("sty");
    expect(classify(54).key).toBe("super");
    expect(classify(80).key).toBe("super");
  });

  it("gives every class a colour", () => {
    for (const c of CLASSES) expect(c.color).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

describe("interpolation", () => {
  it("fills a 6-hour gap with 30-minute steps", () => {
    const rows = [
      { time: 0, lat: 0, lon: 0, windMs: 10 },
      { time: 360, lat: 1, lon: 2, windMs: 20 },
    ];
    const s = interpolate(rows, 30);
    expect(s).toHaveLength(13);
    expect(s[0].interp).toBe(false);
    expect(s[6].lat).toBeCloseTo(0.5, 6);
    expect(s[6].lon).toBeCloseTo(1, 6);
    expect(s[6].windMs).toBeCloseTo(15, 6);
    expect(s[12].interp).toBe(false);
  });

  it("keeps a single fix as is", () => {
    const s = interpolate([{ time: 0, lat: 1, lon: 2, windMs: 30 }], 30);
    expect(s).toHaveLength(1);
    expect(s[0].interp).toBe(false);
  });

  it("does not invent wind when an endpoint has none", () => {
    const s = interpolate([{ time: 0, lat: 0, lon: 0, windMs: null }, { time: 120, lat: 1, lon: 1, windMs: 30 }], 30);
    expect(s[2].windMs).toBeNull();
  });
});

describe("analysis of the sample", () => {
  const parsed = parseTrack(SAMPLE);
  const res = analyzeTrack(parsed.rows, { point: POINT, stepMin: 30 });

  it("counts fixes, hours and track length", () => {
    expect(res.fixes).toHaveLength(19);
    expect(res.hours).toBe(108);
    expect(Math.round(res.distanceKm)).toBe(2367);
    expect(res.meanSpeedKmh).toBeCloseTo(21.9, 1);
  });

  it("finds the peak wind and lowest pressure", () => {
    expect(res.peak.windMs).toBe(46);
    expect(fmtTime(res.peak.time)).toBe("2026-08-25 06:00");
    expect(res.low.pressure).toBe(958);
  });

  it("finds the closest approach to Seoul on the interpolated track", () => {
    expect(Math.round(res.closest.distKm)).toBe(56);
    expect(fmtTime(res.closest.time)).toBe("2026-08-27 04:30");
    expect(res.closest.interp).toBe(true);
    expect(res.moving).toBe("pass");
    expect(res.bearingFromPoint).toBeGreaterThan(100);
    expect(res.bearingFromPoint).toBeLessThan(120);
  });

  it("reports ring entry and exit", () => {
    const e300 = res.entries.find((e) => e.km === 300);
    expect(fmtTime(e300.enter)).toBe("2026-08-26 16:00");
    expect(e300.exit).toBeGreaterThan(e300.enter);
    const e100 = res.entries.find((e) => e.km === 100);
    expect(e100.enter).not.toBeNull();
  });

  it("class counts add up to the fix count", () => {
    const total = Object.values(res.counts.classes).reduce((a, b) => a + b, 0);
    expect(total).toBe(19);
    expect(res.counts.classes.sty).toBe(2);
    expect(res.counts.fixes).toBe(19);
    expect(res.counts.interp).toBe(217);
  });

  it("moves the answer when the point moves", () => {
    const busan = analyzeTrack(parsed.rows, { point: DEFAULT_POINTS.find((p) => p.key === "busan"), stepMin: 30 });
    expect(Math.round(busan.closest.distKm)).not.toBe(56);
    expect(busan.closest.distKm).toBeGreaterThan(0);
  });

  it("uses the interpolation step it is given", () => {
    const coarse = analyzeTrack(parsed.rows, { point: POINT, stepMin: 120 });
    expect(coarse.counts.interp).toBeLessThan(res.counts.interp);
    expect(Math.abs(Math.round(coarse.closest.distKm) - 56)).toBeLessThan(40);
  });

  it("survives a two-row track", () => {
    const p = parseTrack("time,lat,lon,wind\n2026-08-25 00:00,20,130,25\n2026-08-25 06:00,21,130,30");
    const r = analyzeTrack(p.rows, { point: POINT, stepMin: 30 });
    expect(r.fixes).toHaveLength(2);
    expect(r.closest).not.toBeNull();
    expect(Number.isFinite(r.distanceKm)).toBe(true);
  });
});

describe("projection", () => {
  it("keeps a track inside the frame", () => {
    const rows = parseTrack(SAMPLE).rows;
    const b = projectBounds(rows, 2, 10);
    const p = makeProjection(b, 680, 480);
    for (const r of rows) {
      const x = p.x(r.lon), y = p.y(r.lat);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(680);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(480);
    }
  });

  it("stays inside the East Asia box", () => {
    const b = projectBounds([{ lat: 10, lon: 105 }, { lat: 50, lon: 160 }], 2, 10);
    expect(b.lon0).toBeGreaterThanOrEqual(104);
    expect(b.lon1).toBeLessThanOrEqual(161);
    expect(b.lat0).toBeGreaterThanOrEqual(0);
    expect(b.lat1).toBeLessThanOrEqual(51);
  });
});

describe("findings and exports", () => {
  const parsed = parseTrack(SAMPLE);
  const res = analyzeTrack(parsed.rows, { point: POINT, stepMin: 30 });
  const f = findings(res, { sample: true });

  it("puts the sample flag first", () => {
    expect(f[0].code).toBe("sample");
  });

  it("carries conditions with the numbers", () => {
    const points = f.find((x) => x.code === "points");
    expect(points.n).toBe(19);
    expect(points.hours).toBe(108);
    const closest = f.find((x) => x.code === "closest");
    expect(closest.km).toBe(56);
    expect(closest.interp).toBe(true);
    const method = f.find((x) => x.code === "method");
    expect(method.step).toBe(30);
  });

  it("mentions every ring that was entered", () => {
    const entered = f.filter((x) => x.code === "threshold").map((x) => x.km);
    expect(entered).toEqual([100, 200, 300, 500]);
  });

  it("writes CSV with a header and one line per fix", () => {
    const csv = toCSV(res);
    const lines = csv.trim().split("\n");
    expect(lines).toHaveLength(20);
    expect(lines[0].split(",")).toHaveLength(10);
    expect(lines[1].startsWith("2026-08-23 00:00")).toBe(true);
  });

  it("writes Markdown with numbered sentences and a table", () => {
    const md = toMarkdown(res, ["첫 문장", "둘째 문장"]);
    expect(md.startsWith("# ")).toBe(true);
    expect(md).toContain("1. 첫 문장");
    expect(md).toContain("| --- |");
    expect(md.split("\n").filter((l) => l.startsWith("| 2026-")).length).toBe(19);
  });
});
