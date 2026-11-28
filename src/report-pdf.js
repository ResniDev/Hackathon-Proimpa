import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { collectReportData, dateLabel, executiveSummary, missing } from "./report-model.js";

export function createReportPdf(project, start, end) {
  const data = collectReportData(project, start, end);
  const pdf = new jsPDF({ compress: true });
  const green = [28, 71, 56];
  pdf.setProperties({ title: `Informe técnico · ${project.title}`, author: "PROINPA" });
  pdf.setFillColor(...green).rect(0, 0, 210, 48, "F");
  pdf.setTextColor(221, 239, 214).setFontSize(10).text("PROINPA   /   INFORME TÉCNICO", 15, 13);
  pdf.setTextColor(255).setFontSize(20).text(project.title, 15, 26, { maxWidth: 180 });
  pdf.setFontSize(10).text(`${dateLabel(start)} al ${dateLabel(end)}`, 15, 42);
  let y = 53;
  function section(title, head, body) {
    if (y > 246) { pdf.addPage(); y = 18; }
    pdf.setFont("helvetica", "bold").setTextColor(...green).setFontSize(13).text(title, 15, y + 5);
    autoTable(pdf, {
      startY: y + 9, head: head.length ? [head] : [], body: body.length ? body : [[missing]],
      margin: { top: 15, bottom: 17, left: 15, right: 15 }, theme: "striped",
      styles: { fontSize: 9, cellPadding: 2.6, overflow: "linebreak" },
      headStyles: { fillColor: green }, rowPageBreak: "avoid",
    });
    y = pdf.lastAutoTable.finalY + 7;
  }
  section("Resumen ejecutivo", [], [[executiveSummary(data)]]);
  for (const territory of new Set(data.indicators.map(i => i.territory || "General"))) {
    section(territory, ["Indicador", "Meta", "Avance del período"], data.indicators
      .filter(i => (i.territory || "General") === territory)
      .map(i => [`${i.id} · ${i.description}`, `${i.target ?? missing} ${i.unit || ""}`, i.progress]));
  }
  if (data.visits.length || !data.indicators.length)
    section("Visitas de campo", ["Fecha y lugar", "Actividad", "Registro"], data.visits.map(v => [`${v.date} · ${v.place}`, v.title, `${v.id} · ${v.notes || ""}`]));
  section("Riesgos", [], data.risks.map(r => [`${r.text} (${r.id})`]));
  section("Próximos compromisos", [], data.commitments.map(c => [`${c.date} · ${c.title} · ${c.place} · ${c.lead}`]));
  if (data.observations.length)
    section("Fuentes de evidencia", ["Registro", "Fuente"], data.observations.map(o => [`${o.id} · ${o.indicatorId}`, o.source]));
  const total = pdf.getNumberOfPages();
  for (let page = 1; page <= total; page++) {
    pdf.setPage(page).setFontSize(9).setTextColor(82, 103, 90);
    pdf.text(`PROINPA · ${page} / ${total}`, 195, 288, { align: "right" });
  }
  return pdf;
}
