export const dateLabel = (date) =>
  /^\d{4}-\d{2}-\d{2}$/.test(date || "")
    ? new Intl.DateTimeFormat("es-BO", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(date + "T00:00:00Z"))
    : "Sin fecha";
export const missing = "Sin datos registrados";
export const observationAmount = (o) =>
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
  risks.push(...(project.periodRisks || []).filter(r => r.startDate >= startDate && r.endDate <= endDate));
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

export function executiveSummary(data) {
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

