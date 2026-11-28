import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { get, put } from "@vercel/blob";
import { canReadHistory, historyPage } from "../server/report-history.js";
import { projects } from "../src/data.js";
import { createReportPdf } from "../src/report-pdf.js";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const day = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value + "T");

export default async function reports(req, res) {
  const send = (status, body) => {
    res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify(body));
  };
  try {
    if (req.method === "GET" || req.method === "HEAD") {
      const params = new URL(req.url, "http://localhost").searchParams;
      if (params.has("history")) {
        if (!canReadHistory(req.headers.authorization)) return send(401, {});
        return send(200, await historyPage(params.get("cursor")));
      }
      const id = params.get("id");
      if (!uuid.test(id)) return send(404, { error: "Informe desconocido" });
      let pathname = `informes/${id}.pdf`;
      if (params.has("projectId")) {
        const { projectId, start, end } = Object.fromEntries(params);
        if (!projects.some(p => p.id === projectId) || !day(start) || !day(end)) return send(404, {});
        pathname = `informes/${projectId}/${start}/${end}/${id}.pdf`;
      }
      const stored = await get(pathname, { access: "private" });
      if (!stored?.stream) return send(404, { error: "Informe desconocido" });
      res.writeHead(200, {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="informe-${id}.pdf"`,
        "X-Content-Type-Options": "nosniff",
        "X-Robots-Tag": "noindex",
        "Cache-Control": "public, max-age=31536000, immutable",
      });
      if (req.method === "HEAD") { await stored.stream.cancel(); return res.end(); }
      return await pipeline(Readable.fromWeb(stored.stream), res);
    }
    if (req.method !== "POST") return send(405, { error: "Método no admitido" });
    if (!req.headers["content-type"]?.startsWith("application/json")) return send(415, {});
    let input = req.body;
    if (input === undefined) {
      const chunks = [];
      let length = 0;
      for await (const chunk of req) {
        length += chunk.length;
        if (length > 4_000_000) return send(413, {});
        chunks.push(chunk);
      }
      input = Buffer.concat(chunks).toString();
    }
    if (typeof input === "string") {
      try { input = JSON.parse(input); } catch { return send(400, {}); }
    }
    const { projectId, start, end, visits, upcoming } = input || {};
    const template = projects.find(p => p.id === projectId);
    if (!template || !day(start) || !day(end) || start > end || !Array.isArray(visits) || !Array.isArray(upcoming))
      return send(400, { error: "Datos del informe no válidos" });
    let bytes;
    try {
      bytes = Buffer.from(createReportPdf({ ...template, visits, upcoming }, start, end).output("arraybuffer"));
    } catch { return send(400, { error: "No se pudo preparar el PDF" }); }
    const id = randomUUID();
    await put(`informes/${projectId}/${start}/${end}/${id}.pdf`, bytes, { access: "private", contentType: "application/pdf", addRandomSuffix: false });
    return send(201, { path: "/api/reports?" + new URLSearchParams({ id, projectId, start, end }) });
  } catch {
    if (res.headersSent) return res.destroy();
    send(503, { error: "No se pudo acceder al archivo de informes" });
  }
}
