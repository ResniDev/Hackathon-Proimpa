import "./technical-report.css";

const esc = (v = "") =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const dateLabel = (date) =>
  /^\d{4}-\d{2}-\d{2}$/.test(date || "")
    ? new Intl.DateTimeFormat("es-BO", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(date + "T00:00:00Z"))
    : "Sin fecha";
const missing = "Sin datos registrados";
const observationAmount = (o) =>
  typeof o.value === "number"
    ? `${o.value} de ${o.indicator?.target ?? missing} ${o.indicator?.unit || ""}`
    : String(o.value);

export function collectReportData(project, startDate, endDate) {
  const visits = (project.visits || [])
    .filter(
      (v) => v.status === "Synced" && v.date >= startDate && v.date <= endDate,
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const territories = [
    ...new Set(visits.map((v) => v.place).filter(Boolean)),
  ].map((place) => ({
    place,
    visits: visits.filter((v) => v.place === place),
  }));
  const observations = (project.observations || []).filter(
    (o) => o.startDate >= startDate && o.endDate <= endDate,
  );
  const indicators = (project.indicators || []).map((indicator) => {
    const evidence = visits.flatMap((visit) =>
      (visit.measures || [])
        .filter(
          (m) =>
            m.indicatorId === indicator.id &&
            typeof m.value === "number" &&
            Number.isFinite(m.value),
        )
        .map((m) => ({ value: m.value, id: visit.id })),
    );
    const aggregate = observations.filter(
      (o) => o.indicatorId === indicator.id,
    );
    const values = [
      ...evidence.map((item) => ({ value: item.value, source: item.id })),
      ...aggregate.map((o) => ({ value: o.value, source: o.id })),
    ];
    const progress = values.length
      ? indicator.aggregation === "sum" &&
        values.every(
          (v) => typeof v.value === "number" && Number.isFinite(v.value),
        )
        ? String(values.reduce((sum, v) => sum + v.value, 0))
        : values.map((v) => `${v.value} (${v.source})`).join("; ")
      : missing;
    return {
      ...indicator,
      progress,
      evidence: [...new Set(values.map((item) => item.source))],
    };
  });
  const fieldMeasures = visits.flatMap((visit) =>
    (visit.measures || []).map((m) => ({
      id: visit.id,
      indicatorId: m.indicatorId,
      value: m.value,
      territory:
        indicators.find((i) => i.id === m.indicatorId)?.territory ||
        visit.place,
      startDate: visit.date,
      endDate: visit.date,
    })),
  );
  const territorialObservations = [...observations, ...fieldMeasures].map(
    (o) => ({
      ...o,
      indicator: indicators.find((i) => i.id === o.indicatorId),
    }),
  );
  const risks = visits.flatMap((v) =>
    [
      ...(Array.isArray(v.risks) ? v.risks : v.risks ? [v.risks] : []),
      ...(v.reportLabels?.section === "riesgos" && v.notes ? [v.notes] : []),
    ].map((risk) => ({ text: String(risk), id: v.id })),
  );
  const commitments = (project.upcoming || [])
    .filter((item) => item.date > endDate)
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    visits,
    territories,
    indicators,
    risks,
    commitments,
    observations,
    territorialObservations,
  };
}

function executiveSummary(data) {
  const covered = data.indicators.filter((i) => i.evidence.length).length;
  if (!covered)
    return data.indicators.length
      ? "El período no tiene mediciones vinculadas a la matriz."
      : "El informe reúne las actividades registradas por el equipo de campo.";
  const byTerritory = new Map();
  for (const o of data.territorialObservations) {
    if (typeof o.value === "number" && !byTerritory.has(o.territory))
      byTerritory.set(o.territory, o);
  }
  const examples = Array.from(byTerritory.values())
    .slice(0, 3)
    .map((o) => `${o.territory}: ${observationAmount(o)} (${o.id}).`);
  return `Hay avances documentados en ${covered} de ${data.indicators.length} filas de la matriz. ${examples.join(" ")}`;
}

export function renderReportForm(project) {
  const now = new Date();
  const end = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
  const start = project.reportingPeriod?.startDate || end.slice(0, 8) + "01";
  const defaultEnd = project.reportingPeriod?.endDate || end;
  return `<section class="report-builder card"><div><span class="report-eyebrow">INFORME TÉCNICO</span><h2>Preparar informe</h2><p>Selecciona el período para revisar los registros sincronizados antes de descargar el documento Word.</p></div><form id="technical-report-form" class="report-form"><label>Desde<input type="date" name="startDate" required value="${esc(start)}"></label><label>Hasta<input type="date" name="endDate" required value="${esc(defaultEnd)}"></label><div class="report-form-actions"><button class="button secondary" type="submit" name="action" value="preview">Vista previa</button><button class="button primary" type="submit" name="action" value="download">Descargar Word</button></div></form><div id="technical-report-preview" aria-live="polite"></div></section>`;
}

export function renderReportPreview(project, startDate, endDate) {
  const data = collectReportData(project, startDate, endDate);
  const rows = [...data.indicators]
    .sort((a, b) => (a.territory || "").localeCompare(b.territory || "", "es"))
    .map(
      (i) =>
        `<tr><td>${esc(i.territory || missing)}</td><td>${esc(i.level || missing)}<br>${esc(i.summary || "")}</td><td>${esc(i.description || missing)}<br><small>${esc(i.id)} · ${esc(i.responsible || "Responsable sin asignar")}</small></td><td>${esc(i.target ?? missing)} ${esc(i.unit || "")}</td><td>${esc(i.progress)} ${i.progress === missing || i.aggregation !== "sum" ? "" : esc(i.unit || "")}</td><td>${esc(i.evidence.join(", ") || "—")}</td></tr>`,
    )
    .join("");
  const summary = executiveSummary(data);
  const territories = [
    ...new Set([
      ...data.territories.map((t) => t.place),
      ...data.territorialObservations.map((o) => o.territory),
    ]),
  ]
    .filter(Boolean)
    .map((place) => ({
      place,
      visits: data.visits.filter((v) => v.place === place),
      observations: data.territorialObservations.filter(
        (o) => o.territory === place,
      ),
    }));
  return `<div class="report-preview"><div class="report-preview-heading"><div><span class="report-eyebrow">VISTA PREVIA</span><h3>${esc(project.title)}</h3><p>${esc(dateLabel(startDate))} — ${esc(dateLabel(endDate))}</p></div><span class="report-count">${data.visits.length} visitas sincronizadas</span></div><h4>Resumen ejecutivo</h4><p>${esc(summary)} Se registraron ${data.visits.length} visitas de campo en el período.</p><h4>Progreso general por territorio</h4>${territories.length ? `<ul>${territories.map((t) => `<li><strong>${esc(t.place)}</strong>: ${t.visits.length} visita(s). ${esc(t.observations.map((o) => `${observationAmount(o)} (${o.indicatorId}; ${o.id})`).join("; "))}</li>`).join("")}</ul>` : `<p>${missing} para el período.</p>`}<h4>Resultados por indicador</h4>${rows ? `<div class="report-table-wrap"><table><thead><tr><th>Territorio</th><th>Nivel / resumen MML</th><th>Indicador / responsable</th><th>Meta</th><th>Avance período</th><th>Ref.</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p>${missing}: no hay indicadores configurados.</p>`}<h4>Riesgos</h4>${data.risks.length ? `<ul>${data.risks.map((r) => `<li>${esc(r.text)} (${esc(r.id)})</li>`).join("")}</ul>` : `<p>${missing}.</p>`}<h4>Próximos compromisos</h4>${data.commitments.length ? `<ul>${data.commitments.map((c) => `<li>${esc(dateLabel(c.date))}: ${esc(c.title)} · ${esc(c.place)} · ${esc(c.lead)} (${esc(c.id)})</li>`).join("")}</ul>` : `<p>${missing}.</p>`}<h4>Fuentes de evidencia</h4><p>${esc([...data.visits.map((v) => `${v.id}${v.reportLabels?.kind ? ` · ${v.reportLabels.kind}` : ""}${v.reportLabels?.evidence ? ` · ${v.reportLabels.evidence}` : ""}${v.reportLabels?.section ? ` · ${v.reportLabels.section}` : ""}`), ...data.observations.map((o) => `${o.id} · ${o.indicatorId} · ${dateLabel(o.startDate)}–${dateLabel(o.endDate)} · ${o.source || missing}`)].join("; ") || missing)}</p></div>`;
}

export async function downloadTechnicalReport(project, startDate, endDate) {
  const {
    Document,
    Packer,
    Paragraph,
    TextRun,
    Table,
    TableRow,
    TableCell,
    WidthType,
    HeadingLevel,
    PageOrientation,
  } = await import("docx");
  const para = (text, options = {}) =>
    new Paragraph({ text: String(text), spacing: { after: 120 }, ...options });
  const heading = (text) => para(text, { heading: HeadingLevel.HEADING_2 });
  const cell = (text, bold = false) =>
    new TableCell({
      children: [
        new Paragraph({
          children: [new TextRun({ text: String(text), bold, size: 19 })],
        }),
      ],
    });
  const d = collectReportData(project, startDate, endDate);
  const resultText = (o) =>
    `${o.territory}: ${observationAmount(o)} — ${o.indicator?.description || o.indicatorId} (${dateLabel(o.startDate)} a ${dateLabel(o.endDate)}; ${o.id}).`;
  const summary = executiveSummary(d);
  const territoryNames = [
    ...new Set([
      ...d.territories.map((t) => t.place),
      ...d.territorialObservations.map((o) => o.territory),
    ]),
  ].filter(Boolean);
  const children = [
    para("Informe técnico de " + project.title, {
      heading: HeadingLevel.TITLE,
    }),
    para(`Período: ${dateLabel(startDate)} — ${dateLabel(endDate)}`),
    heading("Resumen ejecutivo"),
    para(summary),
    para(`Se registraron ${d.visits.length} visitas de campo en el período.`),
    heading("Progreso general por territorio"),
    ...(territoryNames.length
      ? territoryNames.map((place) =>
          para(
            `${place}: ${d.visits.filter((v) => v.place === place).length} visita(s). ${d.territorialObservations
              .filter((o) => o.territory === place)
              .map(resultText)
              .join(" ")}`,
          ),
        )
      : [para(missing)]),
    heading("Resultados por indicador"),
  ];
  for (const territory of [
    ...new Set(d.indicators.map((i) => i.territory || missing)),
  ].sort((a, b) => a.localeCompare(b, "es"))) {
    children.push(heading(territory));
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              "Nivel / resumen MML",
              "Indicador / responsable",
              "Meta",
              "Avance período",
              "Ref.",
            ].map((x) => cell(x, true)),
          }),
          ...d.indicators
            .filter((i) => (i.territory || missing) === territory)
            .map(
              (i) =>
                new TableRow({
                  cantSplit: true,
                  children: [
                    `${i.level || missing}\n${i.summary || ""}`,
                    `${i.description || missing}\n${i.id} · ${i.responsible || "Responsable sin asignar"}`,
                    `${i.target ?? missing} ${i.unit || ""}`,
                    `${i.progress}${i.progress === missing || i.aggregation !== "sum" ? "" : " " + (i.unit || "")}`,
                    i.evidence.join(", ") || "—",
                  ].map((x) => cell(x)),
                }),
            ),
        ],
      }),
    );
  }
  if (!d.indicators.length)
    children.push(para(`${missing}: no hay indicadores configurados.`));
  children.push(
    heading("Riesgos"),
    ...(d.risks.length
      ? d.risks.map((r) => para(`${r.text} (${r.id})`))
      : [para(missing)]),
    heading("Próximos compromisos"),
    ...(d.commitments.length
      ? d.commitments.map((c) =>
          para(
            `${dateLabel(c.date)}: ${c.title} · ${c.place} · ${c.lead} (${c.id})`,
          ),
        )
      : [para(missing)]),
    heading("Fuentes de evidencia"),
    ...d.visits.map((v) =>
      para(
        `${v.id} · ${v.title} · ${dateLabel(v.date)}${v.reportLabels?.evidence ? ` · ${v.reportLabels.evidence}` : ""}`,
      ),
    ),
    ...d.observations.map((o) =>
      para(
        `${o.id} · ${o.indicatorId} · ${dateLabel(o.startDate)} a ${dateLabel(o.endDate)} · ${o.source || missing}`,
      ),
    ),
    ...(!d.visits.length && !d.observations.length ? [para(missing)] : []),
  );
  const blob = await Packer.toBlob(
    new Document({
      sections: [
        {
          properties: {
            page: { size: { orientation: PageOrientation.LANDSCAPE } },
          },
          children,
        },
      ],
    }),
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `informe-tecnico-${startDate}-${endDate}.docx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
