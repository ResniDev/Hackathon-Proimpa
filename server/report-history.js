import { timingSafeEqual, createHash } from "node:crypto";
import { inflateSync } from "node:zlib";
import { get, list } from "@vercel/blob";
import { projects } from "../src/data.js";

export function canReadHistory(header, key = process.env.REPORT_HISTORY_KEY) {
  if (!key || !header) return false;
  const digest = text => createHash("sha256").update(text).digest();
  return timingSafeEqual(digest(header), digest(`Bearer ${key}`));
}

const months = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(" ");
function isoDate(day, month, year) {
  return [year, String(months.indexOf(month) + 1).padStart(2, "0"), day.padStart(2, "0")].join("-");
}

// The original jsPDF format stores the title and reporting period on page one.
async function originalPeriod(pathname) {
  const file = await get(pathname, { access: "private" });
  if (!file?.stream) throw new Error("Missing PDF");
  const bytes = Buffer.from(await new Response(file.stream).arrayBuffer());
  const stream = /stream\r?\n([\s\S]*?)\r?\nendstream/.exec(bytes.toString("latin1"));
  if (!stream) return {};
  const page = inflateSync(Buffer.from(stream[1], "latin1")).toString("latin1");
  const project = projects.find(p => page.includes(`(${p.title}) Tj`));
  const dates = /\((\d+) de ([a-z]+) de (\d{4}) al (\d+) de ([a-z]+) de (\d{4})\) Tj/.exec(page);
  if (!dates) return { projectId: project?.id };
  return { projectId: project?.id, start: isoDate(...dates.slice(1,4)), end: isoDate(...dates.slice(4,7)) };
}
export async function historyPage(cursor) {
  const page = await list({ prefix: "informes/", limit: 100, cursor: cursor || undefined });
  const reports = [];
  if (!cursor) reports.push({
    projectId: "mercados", start: "2026-01-01", end: "2026-04-30",
    path: "/informes/mercados-2026-01-04.pdf", createdAt: null,
  });
  for (const blob of page.blobs) {
    const parts = blob.pathname.split("/");
    const filename = parts.pop();
    if (!/^[0-9a-f-]{36}\.pdf$/.test(filename)) continue;
    const id = filename.slice(0, -4);
    const params = new URLSearchParams({ id });
    let metadata;
    if (parts.length === 4) {
      const [, projectId, start, end] = parts;
      metadata = { projectId, start, end };
      for (const [key, value] of Object.entries(metadata)) params.set(key, value);
    } else if (parts.length === 1) {
      metadata = await originalPeriod(blob.pathname);
    } else continue;
    reports.push({ ...metadata, createdAt: blob.uploadedAt, path: "/api/reports?" + params });
  }
  return { reports, cursor: page.hasMore ? page.cursor : null };
}
