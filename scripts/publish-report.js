import { mkdir, writeFile } from "node:fs/promises";
import { mercados } from "../src/mercados.js";
import { createReportPdf } from "../src/report-pdf.js";
const folder = new URL("../public/informes/", import.meta.url);
await mkdir(folder, { recursive: true });
const { startDate, endDate } = mercados.reportingPeriod;
const pdf = createReportPdf(mercados, startDate, endDate);
await writeFile(new URL("mercados-2026-01-04.pdf", folder), new Uint8Array(pdf.output("arraybuffer")));
