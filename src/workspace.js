import { projects as seed, staff } from "./data.js";

const storageKey = "proinpa:campo:v1";
const initial = {
  projects: structuredClone(seed),
  conversations: {},
  drafts: {},
};
export function loadWorkspace() {
  const stored = localStorage.getItem(storageKey);
  if (!stored) return structuredClone(initial);
  const state = JSON.parse(stored);
  for (const template of seed) {
    if (!state.projects.some((p) => p.id === template.id))
      state.projects.push(structuredClone(template));
  }
  const markets = state.projects.find(p => p.id === "mercados");
  const template = seed.find(p => p.id === "mercados");
  if (markets && template) {
    for (const key of ["observations", "upcoming", "periodRisks"]) {
      markets[key] ||= [];
      for (const item of template[key]) {
        if (!markets[key].some(existing => existing.id === item.id)) markets[key].push(structuredClone(item));
      }
    }
  }
  return state;
}
export function saveWorkspace(state) {
  const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
  if ((saved?.revision || 0) !== (state.revision || 0)) {
    throw new Error(
      "Otra pestaña modificó el proyecto. Recarga la página antes de volver a enviar el cambio.",
    );
  }
  const revision = (state.revision || 0) + 1;
  localStorage.setItem(storageKey, JSON.stringify({ ...state, revision }));
  state.revision = revision;
}
export function localDay() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/La_Paz",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function activityRows(project) {
  return project.activities.map((activity) => {
    const baseline = seed
      .find((p) => p.id === project.id)
      .visits.filter((v) => v.activity === activity.code).length;
    const recorded = project.visits.filter(
      (v) => v.activity === activity.code && v.status === "Synced",
    ).length;
    return { ...activity, count: activity.complete - baseline + recorded };
  });
}
export function projectContext(state, projectId) {
  return {
    projectId,
    staff,
    projects: state.projects.map((p) => ({
      ...p,
      activities: activityRows(p),
      visits: p.visits.map(({ evidence, ...v }) => ({
        ...v,
        evidence: evidence?.name || null,
      })),
    })),
  };
}
export function suggestions(project, today) {
  const rows = [];
  if (project.reportingPeriod) {
    const { startDate, endDate } = project.reportingPeriod;
    rows.push({
      id: "technical",
      title: "Generar informe técnico",
      detail: "Matriz, resultados y evidencias del período",
      prompt: `Genera y descarga el informe técnico en Word del proyecto actual del ${startDate} al ${endDate}.`,
    });
  }
  const queued = project.visits.filter((v) => v.status === "Queued").length;
  if (queued)
    rows.push({
      id: "drafts",
      title: "Incorporar borradores",
      detail: queued + " pendientes de pasar a informes",
      prompt:
        "Incorpora los borradores guardados de este proyecto a los informes.",
    });
  const next = [...project.upcoming].sort((a, b) =>
    a.date.localeCompare(b.date),
  )[0];
  if (next)
    rows.push({
      id: "next",
      title:
        next.date < today
          ? "Revisar visita pendiente"
          : "Preparar la próxima salida",
      detail:
        next.place +
        " · " +
        new Intl.DateTimeFormat("es-BO", {
          day: "numeric",
          month: "short",
          timeZone: "UTC",
        }).format(new Date(next.date + "T12:00:00Z")),
      prompt:
        "Prepara mi salida «" +
        next.title +
        "» del " +
        next.date +
        " en " +
        next.place +
        ". Revisa los antecedentes del lugar y dime qué conviene llevar o registrar.",
    });
  const activity = activityRows(project)
    .filter((a) => a.count < a.target)
    .sort((a, b) => a.count / a.target - b.count / b.target)[0];
  if (activity)
    rows.push({
      id: "matrix",
      title: "Revisar avance",
      detail:
        activity.code +
        " · " +
        activity.count +
        " de " +
        activity.target +
        " entregables",
      prompt:
        "Revisa la actividad " +
        activity.code +
        " y propón el siguiente paso según la matriz y la agenda.",
    });
  const hours = project.visits.reduce(
    (sum, v) => sum + (v.status === "Synced" ? v.hours : 0),
    0,
  );
  rows.push({
    id: "hours",
    title: "Descargar hoja de tiempo",
    detail:
      new Intl.NumberFormat("es-BO").format(hours) +
      " horas registradas en el proyecto",
    prompt: "Descarga la hoja de tiempo del proyecto actual.",
  });
  return rows;
}
export function nextVisitId(projects) {
  const highest = Math.max(
    0,
    ...projects.flatMap((p) =>
      p.visits.map((v) => Number(v.id.replace("FV-", "")) || 0),
    ),
  );
  return "FV-" + String(highest + 1).padStart(3, "0");
}
export function applyRecordAction(state, action) {
  const p = state.projects.find((p) => p.id === action.projectId);
  if (!p) throw new Error("No se encontró el proyecto.");
  const { type, projectId, ...fields } = action;
  if (type === "draft_visit" || type === "record_visit") {
    const id = nextVisitId(state.projects);
    const draft = type === "draft_visit";
    if (!draft && fields.upcomingId) {
      const index = p.upcoming.findIndex(
        (item) => item.id === fields.upcomingId,
      );
      if (index < 0)
        throw new Error("La salida ya no está pendiente en la agenda.");
      p.upcoming.splice(index, 1);
    }
    p.visits.unshift({
      ...fields,
      id,
      status: draft ? "Queued" : "Synced",
      isNew: true,
    });
    return draft
      ? "Borrador guardado · " + id
      : "Visita " +
          id +
          " registrada · " +
          fields.hours +
          " h en la hoja de tiempo";
  }
  if (type === "update_visit") {
    const v = p.visits.find((v) => v.id === action.visitId);
    if (!v) throw new Error("No se encontró la visita.");
    Object.assign(v, action.fields);
    return "Visita " + v.id + " actualizada";
  }
  if (type === "schedule_visit") {
    p.upcoming.push({ ...fields, id: crypto.randomUUID() });
    return "Salida programada · " + fields.place + " · " + fields.date;
  }
  if (type === "reschedule_visit") {
    const item = p.upcoming.find((v) => v.id === action.upcomingId);
    if (!item) throw new Error("No se encontró la salida.");
    item.date = action.date;
    return "Salida reprogramada · " + item.place + " · " + item.date;
  }
  if (type === "sync_visits") {
    const drafts = p.visits.filter((v) => v.status === "Queued");
    drafts.forEach((v) => {
      v.status = "Synced";
    });
    return drafts.length + " borradores incorporados a los informes";
  }
  throw new Error("Acción desconocida.");
}
