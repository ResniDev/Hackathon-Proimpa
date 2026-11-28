import { mountHistory, renderHistory } from "./report-history.js";
import { mountReportStudio } from "./report-studio.js";
import { mountFleet } from "./fleet.js";
import {
  renderReportForm,
  renderReportPreview,
  downloadTechnicalReport,
} from "./technical-report.js";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import {
  createIcons,
  Truck, Navigation, Users, List, Radio, Mountain, Crosshair, Fuel, TriangleAlert, Radar, Layers, Scan, Sparkles,
  MessageSquare,
  Activity,
  ArrowDownToLine,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock3,
  CloudOff,
  CloudUpload,
  FileText,
  FolderKanban,
  ImagePlus,
  LayoutDashboard,
  MapPin,
  Plus,
  Sprout,
  X,
} from "lucide";
import { staff } from "./data.js";
import {
  activityRows,
  applyRecordAction,
  loadWorkspace,
  localDay,
  projectContext,
  saveWorkspace,
  suggestions,
} from "./workspace.js";
import { renderFieldChat } from "./FieldChat.js";
import { startDictation, stopDictation, voiceAvailable } from "./voice.js";
import "./style.css";
import.meta.glob("./andes.css", { eager: true });

const icons = {
  Truck, Navigation, Users, List, Radio, Mountain, Crosshair, Fuel, TriangleAlert, Radar, Layers, Scan, Sparkles,
  MessageSquare,
  Activity,
  ArrowDownToLine,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock3,
  CloudOff,
  CloudUpload,
  FileText,
  FolderKanban,
  ImagePlus,
  LayoutDashboard,
  MapPin,
  Plus,
  Sprout,
  X,
};
const icon = (name) => '<i data-lucide="' + name + '" aria-hidden="true"></i>';
const app = document.querySelector("#app");
const dialog = document.querySelector("#dialog");
const announcement = document.querySelector("#announcement");
const nav = [
  ["Chat", "message-square"],
  ["Fleet", "map-pin"],
  ["Overview", "layout-dashboard"],
  ["Activities", "folder-kanban"],
  ["Field visits", "clipboard-list"],
  ["Reports", "file-text"],
  ["History", "clock-3"],
];
const layouts = {
  overview: "Operations overview",
  briefing: "Field briefing",
  focus: "Activity monitor",
};
const requestedLayout = new URLSearchParams(location.search).get("variant");
const layout = Object.hasOwn(layouts, requestedLayout)
  ? requestedLayout
  : "overview";
let state = loadWorkspace();
let projects = state.projects;
let project =
  projects.find(
    (p) => p.id === new URLSearchParams(location.search).get("proyecto"),
  ) || projects[0];
const names = {
  Fleet: "Rutas",
  Chat: "Asistente",
  Overview: "Resumen",
  Activities: "Actividades",
  "Field visits": "Visitas",
  Reports: "Informes",
  History: "Historial de informes",
};
const pendingRequests = new Set();
let listening = false;
let voiceNotice = "";
let page = new URLSearchParams(location.search).get("view") === "historial" ? "History" : new URLSearchParams(location.search).get("view") === "informes" ? "Reports" : new URLSearchParams(location.search).get("view") === "rutas" ? "Fleet" : Object.hasOwn(layouts, requestedLayout) ? "Overview" : "Chat";
let disposeFleet;
let disposeReport;

let toastTimer;

function escape(value) {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character],
  );
}

function formatDate(value) {
  return new Intl.DateTimeFormat("es-BO", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value + "T00:00:00Z"));
}

function refreshIcons() {
  createIcons({ icons });
}

function notify(message) {
  announcement.textContent = message;
  const toast = document.querySelector(".toast");
  toast.querySelector("span").textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 4000);
}

function matrix() {
  return activityRows(project);
}

function stats() {
  const rows = matrix();
  const complete = rows.reduce((sum, row) => sum + row.count, 0);
  const target = rows.reduce((sum, row) => sum + row.target, 0);
  const synced = project.visits.filter((visit) => visit.status === "Synced");
  const hours = synced.reduce((sum, visit) => sum + visit.hours, 0);
  return [
    [
      project.indicators ? "Metas territoriales" : "Avance del proyecto",
      project.indicators?.length ??
        (target ? Math.round((complete / target) * 100) + "%" : "—"),
      project.indicators
        ? "Matriz de marco lógico"
        : complete + " de " + target + " entregables",
      "activity",
      "green",
    ],
    [
      "Visitas de campo",
      synced.length,
      "Visitas registradas",
      "clipboard-list",
      "blue",
    ],
    ["Horas registradas", hours + "h", "Del equipo técnico", "clock-3", "gold"],
    [
      "Próximas salidas",
      project.upcoming.length,
      "En la agenda",
      "calendar-days",
      "violet",
    ],
  ]
    .map(
      ([label, value, detail, symbol, color]) =>
        `<article class="stat card"><span class="stat-icon ${color}">${icon(symbol)}</span><p>${label}</p><strong>${value}</strong><small>${detail}</small></article>`,
    )
    .join("");
}

function hero() {
  return `<section class="hero ${project.id === "valleys" ? "hero-valleys" : ""}">
    <div class="hero-content"><span class="hero-label"><i></i> PROYECTO ACTIVO</span>
    <h2>${project.title}</h2><p>${project.description}</p>
    <span class="hero-location">${icon("map-pin")} ${project.location}</span></div>
  </section>`;
}

function activityCard(full = false) {
  if (project.indicators) {
    const listed = full ? project.indicators : project.indicators.slice(0, 4);
    return `<section class="card panel"><div class="section-head"><div><h2>Matriz de marco lógico</h2><p>Metas 2026 · ${project.indicators.length} filas de seguimiento</p></div>${full ? "" : '<button class="text-button" data-page="Activities">Ver matriz</button>'}</div><div class="table-scroll"><table><thead><tr><th>INDICADOR</th><th>TERRITORIO</th><th>META 2026</th></tr></thead><tbody>${listed.map((i) => `<tr><td><b>${escape(i.id)}</b><small>${escape(i.description)}</small></td><td>${escape(i.territory)}</td><td>${i.target} ${escape(i.unit)}</td></tr>`).join("")}</tbody></table></div></section>`;
  }
  return `<section class="card panel"><div class="section-head"><div><h2>Matriz de actividades</h2><p>Avance de los entregables previstos</p></div>
    ${full ? "" : '<button class="text-button" data-page="Activities">Ver matriz ' + icon("chevron-right") + "</button>"}</div>
    <div class="matrix">${matrix()
      .map(
        (row) =>
          `<div class="activity-row"><div class="activity-name"><span class="code">${row.code}</span><span>${row.name}</span></div><div class="meter-cell"><progress max="${row.target}" value="${row.count}" aria-label="${row.name}"></progress><span>${row.count}/${row.target}</span></div></div>`,
      )
      .join("")}</div>
  </section>`;
}

function schedule() {
  return `<section class="card panel schedule"><div class="section-head"><div><h2>Próximas salidas</h2><p>Agenda del equipo técnico</p></div><span class="schedule-icon">${icon("calendar-days")}</span></div>
    <div>${[...project.upcoming]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(
        ({ date, title, place, lead }) =>
          `<article class="scheduled"><div class="date-tile"><b>${date.slice(8)}</b><span>${new Intl.DateTimeFormat("es-BO", { month: "short", timeZone: "UTC" }).format(new Date(date + "T12:00:00Z"))}</span></div><div><strong>${escape(title)}</strong><p>${escape(place)} <span aria-hidden="true">·</span> ${lead}</p></div></article>`,
      )
      .join("")}</div>
  </section>`;
}

function visitLog(full = false) {
  const visits = full ? project.visits : project.visits.slice(0, 3);
  return `<section class="card panel visits"><div class="section-head"><div><h2>${full ? "Bitácora de visitas" : "Últimas visitas"}</h2><p>Registros vinculados a la matriz de actividades</p></div>
    ${full ? "" : '<button class="text-button" data-page="Field visits">Ver todas ' + icon("chevron-right") + "</button>"}</div>
    <div class="table-scroll"><table><thead><tr><th>VISITA</th><th>ACTIVIDAD</th><th>RESPONSABLE</th><th>HORAS</th><th>ESTADO</th></tr></thead><tbody>
    ${visits
      .map(
        (
          visit,
        ) => `<tr><td><button class="record" data-visit="${visit.id}">${escape(visit.title)}</button><small>${escape(visit.place)} · ${formatDate(visit.date)}</small></td><td><span class="code">${visit.activity}</span></td>
      <td>${visit.lead}</td><td>${visit.hours}h</td><td><span class="status ${visit.status === "Synced" ? "synced" : "queued"}">${icon(visit.status === "Synced" ? "check" : "cloud-off")}${visit.status === "Queued" ? "Borrador" : "Registrada"}</span></td></tr>`,
      )
      .join("")}
    </tbody></table></div></section>`;
}

function reports() {
  const available = project.visits.filter(
    (visit) => visit.status === "Synced",
  ).length;
  return (
    renderReportForm(project) +
    `<div class="report-grid">${[
      [
        "travel",
        "file-text",
        "Informe de viaje",
        "Fechas, lugares, actividades y observaciones de cada salida.",
      ],
      [
        "timesheet",
        "clock-3",
        "Hoja de tiempo",
        "Horas de cada técnico por visita y actividad.",
      ],
    ]
      .map(
        ([kind, symbol, heading, summary]) =>
          `<article class="card panel report-card"><span class="stat-icon green">${icon(symbol)}</span><h2>${heading}</h2><p>${summary}</p><p>${available} visitas registradas</p><button class="button secondary" data-export="${kind}">${icon("arrow-down-to-line")} Descargar CSV</button></article>`,
      )
      .join("")}</div>`
  );
}

function overview() {
  const metrics = '<div class="stats">' + stats() + "</div>";
  if (layout === "briefing")
    return (
      hero() +
      '<div class="split">' +
      visitLog() +
      schedule() +
      "</div>" +
      metrics +
      activityCard()
    );
  if (layout === "focus")
    return (
      '<div class="split focus">' +
      activityCard() +
      schedule() +
      "</div>" +
      metrics +
      visitLog()
    );
  return (
    hero() +
    metrics +
    '<div class="split">' +
    activityCard() +
    schedule() +
    "</div>" +
    visitLog()
  );
}

function render(reportPeriod) {
  disposeReport?.();
  disposeReport = undefined;
  disposeFleet?.();
  disposeFleet = undefined;
  app.classList.toggle('fleet-mode', page === 'Fleet');
  const pending = project.visits.filter(
    (visit) => visit.status === "Queued",
  ).length;
  const subtitles = {
    Overview: project.title,
    Activities: "Entregables previstos y avance registrado.",
    "Field visits": "Bitácora de salidas del equipo técnico.",
    History: "Consulta los PDF guardados por proyecto y período.",
    Reports: "Descarga los informes del proyecto con sus registros de campo.",
  };
  const isChat = page === "Chat";
  app.innerHTML = `<aside class="sidebar"><div class="brand"><span class="brand-mark" aria-hidden="true"><span class="weave-mark"></span></span><div><strong>PROINPA</strong><small>Operaciones de campo</small></div></div>
    <span class="nav-label">NAVEGACIÓN</span><nav aria-label="Navegación principal">${nav
      .map(
        ([label, symbol]) =>
          `<button class="nav-item ${page === label ? "current" : ""}" data-page="${label}" ${page === label ? 'aria-current="page"' : ""}>${icon(symbol)}${names[label]}</button>`,
      )
      .join(
        "",
      )}</nav><div class="sidebar-bottom"><span class="profile-initials">SV</span><div><strong>Sofía Vargas</strong><small>Técnica de campo</small></div></div></aside>
    <div class="workspace"><header class="topbar"><div class="breadcrumb"><span>Campo</span>${icon("chevron-right")}<strong>${names[page]}</strong></div><div class="topbar-actions">
    <label class="project-picker">${icon("folder-kanban")}<span class="sr-only">Proyecto</span><select id="project">${projects.map((p) => `<option value="${p.id}" ${p.id === project.id ? "selected" : ""}>${p.name}</option>`).join("")}</select>${icon("chevron-down")}</label><span class="avatar" title="Sofia Vargas · Técnica de campo">SV</span></div></header>
    <main class="${isChat ? "chat-main" : ""}">${
      isChat
        ? renderFieldChat({
            project,
            messages: state.conversations[project.id] || [],
            suggestions: suggestions(project, localDay()),
            busy: pendingRequests.has(project.id),
            today: localDay(),
            draft: state.drafts[project.id] || "",
            voiceAvailable,
            listening,
            voiceNotice,
          })
        : page === "Fleet" ? '<div id="fleet"></div>' : `
    <div class="page-heading"><div><h1>${names[page]}</h1><p>${subtitles[page]}</p></div><button class="button primary" data-log>${icon("plus")} Registrar visita</button></div>
    ${pending ? `<div class="sync-banner"><b>${pending} borradores pendientes</b><button class="button secondary" data-sync>Incorporar a informes</button></div>` : ""}
    ${{ Overview: overview, Activities: () => activityCard(true), "Field visits": () => visitLog(true), Reports: reports, History: renderHistory }[page]()}`
    }</main></div><div class="toast" hidden>${icon("check")} <span></span></div>`;
  if (page === "Fleet") disposeFleet = mountFleet(document.querySelector("#fleet"), project, localDay(), escape, icon, refreshIcons, projects);
  else refreshIcons();
  if (page === "History") disposeReport = mountHistory(project, projects);
  if (page === "Reports") disposeReport = mountReportStudio(project, reportPeriod);
}

function openVisitForm() {
  dialog.innerHTML = `<form id="visit-form"><div class="dialog-head"><div><p class="eyebrow">VISITAS DE CAMPO</p><h2 id="dialog-title">Registrar visita</h2></div><button class="icon-button" type="button" data-close aria-label="Cerrar">${icon("x")}</button></div>
    <p class="dialog-context">${project.name} · ${project.title}</p>
    <div class="form-grid">
      <label class="wide">Actividad del proyecto<select name="activity">${project.activities.map(({ code, name }) => `<option value="${code}">${code} · ${name}</option>`).join("")}</select></label>
      <label class="wide">Título de la visita<input name="title" required maxlength="100" placeholder="Ej. Seguimiento de parcela"></label>
      <label>Lugar<input name="place" required maxlength="100" value="${project.location}"></label>
      <label>Fecha<input type="date" name="date" required value="${localDay()}"></label>
      <label>Responsable<select name="lead">${staff.map((name) => `<option>${name}</option>`).join("")}</select></label>
      <label>Horas trabajadas<input name="hours" type="number" min="0.5" max="24" step="0.5" required placeholder="Ej. 4"></label>
      <label class="wide">Observaciones<textarea name="notes" rows="3" maxlength="1000"></textarea></label>
      <label class="wide upload">${icon("image-plus")} Foto de evidencia <span>Opcional</span><input name="evidence" type="file" accept="image/*"></label>
    </div><div class="dialog-actions"><button class="button secondary" type="button" data-close>Cancelar</button><button class="button primary" type="submit">${icon("cloud-off")} Guardar borrador</button></div></form>`;
  refreshIcons();
  dialog.showModal();
}

function openVisit(visit) {
  dialog.innerHTML = `<div class="dialog-head"><div><p class="eyebrow">${visit.id} · ${visit.status === "Queued" ? "Borrador" : "Registrada"}</p><h2 id="dialog-title">${escape(visit.title)}</h2></div><button class="icon-button" data-close aria-label="Cerrar">${icon("x")}</button></div>
    <p class="dialog-context">${escape(visit.place)} · ${formatDate(visit.date)}</p>
    <dl class="visit-details"><div><dt>Actividad</dt><dd>${visit.activity}</dd></div><div><dt>Responsable</dt><dd>${visit.lead}</dd></div><div><dt>Horas</dt><dd>${visit.hours}h</dd></div></dl>
    ${visit.reportLabels ? `<p class="visit-notes">${Object.values(visit.reportLabels).map(escape).join(" · ")}</p>` : ""}
    ${(visit.measures || [])
      .map((m) => {
        const ind = project.indicators?.find((i) => i.id === m.indicatorId);
        return ind
          ? `<p class="visit-notes"><b>${escape(ind.id)}</b> · ${m.value} ${escape(ind.unit)} · ${escape(ind.territory)}</p>`
          : "";
      })
      .join("")}
    <p class="visit-notes">${escape(visit.notes || "Sin observaciones registradas.")}</p>
    ${visit.evidence ? `<img class="evidence" src="${visit.evidence.url}" alt="Evidencia de la visita"><p class="attachment-name">${escape(visit.evidence.name)}</p>` : ""}
    <div class="dialog-actions"><button class="button primary" data-close>Cerrar</button></div>`;
  refreshIcons();
  dialog.showModal();
}

function csvCell(value) {
  let text = String(value);
  if (typeof value === "string" && /^\s*[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

function exportReport(kind, target = project) {
  const synced = target.visits.filter((visit) => visit.status === "Synced");
  const rows =
    kind === "travel"
      ? [
          [
            "Proyecto",
            "ID de visita",
            "Fecha",
            "Visita",
            "Lugar",
            "Actividad",
            "Responsable",
            "Observaciones",
            "Archivo de evidencia",
          ],
          ...synced.map((visit) => [
            target.name,
            visit.id,
            visit.date,
            visit.title,
            visit.place,
            visit.activity,
            visit.lead,
            visit.notes || "",
            visit.evidence?.name ?? "",
          ]),
        ]
      : [
          [
            "Proyecto",
            "ID de visita",
            "Fecha",
            "Responsable",
            "Actividad",
            "Horas",
          ],
          ...synced.map((visit) => [
            target.name,
            visit.id,
            visit.date,
            visit.lead,
            visit.activity,
            visit.hours,
          ]),
        ];
  const file = new Blob(
    ["\uFEFF", rows.map((row) => row.map(csvCell).join(",")).join("\r\n")],
    { type: "text/csv;charset=utf-8" },
  );
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement("a"), {
    href: url,
    download:
      target.id +
      "-" +
      (kind === "travel" ? "informe-de-viaje" : "hoja-de-tiempo") +
      ".csv",
  });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notify(
    kind === "travel"
      ? "Informe de viaje descargado"
      : "Hoja de tiempo descargada",
  );
}

app.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.page) {
    stopDictation();
    voiceNotice = "";
    page = button.dataset.page;
    render();
    document.querySelector(".nav-item.current").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  if (button.hasAttribute("data-log")) openVisitForm();
  if (button.dataset.visit)
    openVisit(
      project.visits.find((visit) => visit.id === button.dataset.visit),
    );
  if (button.dataset.export) exportReport(button.dataset.export);
  if (button.hasAttribute("data-sync")) {
    const copy = structuredClone(state);
    applyRecordAction(copy, { type: "sync_visits", projectId: project.id });
    try {
      commit(copy);
    } catch (error) {
      notify(error.message);
      return;
    }
    render();
    notify("Visitas incorporadas a los informes.");
  }
});

app.addEventListener("change", (event) => {
  if (event.target.id === "project") {
    stopDictation();
    voiceNotice = "";
    project = projects.find((item) => item.id === event.target.value);
    render();
    document.querySelector("#project").focus();
  }
});

dialog.addEventListener("click", (event) => {
  if (event.target.closest("[data-close]")) dialog.close();
});

dialog.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const fields = Object.fromEntries(new FormData(form));
  const submit = form.querySelector("[type=submit]");
  submit.disabled = true;
  try {
    const photo = fields.evidence;
    fields.evidence = photo?.size
      ? { name: photo.name, url: await photoData(photo) }
      : null;
    const copy = structuredClone(state);
    applyRecordAction(copy, {
      type: "draft_visit",
      projectId: project.id,
      ...fields,
      hours: Number(fields.hours),
    });
    commit(copy);
    dialog.close();
    page = "Field visits";
    render();
    notify("Borrador guardado en este dispositivo.");
  } catch (error) {
    notify(
      error.name === "QuotaExceededError"
        ? "No se pudo guardar la foto. Prueba con una imagen más pequeña."
        : error.message,
    );
  } finally {
    submit.disabled = false;
  }
});
function photoData(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
function commit(copy) {
  saveWorkspace(copy);
  state = copy;
  projects = copy.projects;
  project = projects.find((p) => p.id === project.id);
}

const viewActions = new Set([
  "navigate",
  "select_project",
  "open_visit",
  "export_report",
]);
function performView(action) {
  const target = projects.find((p) => p.id === action.projectId);
  if (action.type === "export_report" && action.kind === "technical") {
    const end = action.endDate || target.reportingPeriod?.endDate || localDay();
    const start =
      action.startDate ||
      (action.endDate
        ? end.slice(0, 8) + "01"
        : target.reportingPeriod?.startDate || end.slice(0, 8) + "01");
    project = target;
    page = "Reports";
    render({ start, end });
    return downloadTechnicalReport(target, start, end).catch(() =>
      notify("No se pudo generar el documento Word."),
    );
  }
  if (action.type === "export_report") return exportReport(action.kind, target);
  if (target) project = target;
  if (action.type === "navigate") page = action.page;
  render();
  if (action.type === "open_visit")
    openVisit(project.visits.find((v) => v.id === action.visitId));
}

function focusComposer() {
  const field = document.querySelector("#field-message");
  if (field && !field.disabled) field.focus({ preventScroll: true });
  const thread = document.querySelector(".field-conversation");
  if (thread) thread.scrollTop = thread.scrollHeight;
}

async function sendMessage(input) {
  const content = input.trim();
  if (content.length > 8000)
    return notify("Envía una nota de hasta 8.000 caracteres.");
  const id = project.id;
  if (!content || pendingRequests.has(id)) return;
  stopDictation();
  voiceNotice = "";
  const history = (state.conversations[id] ||= []);
  history.push({ role: "user", content });
  state.drafts[id] = "";
  pendingRequests.add(id);
  render();
  focusComposer();
  let views = [];
  try {
    const messages = history
      .filter((m) => !m.error)
      .slice(-30)
      .map((m) => ({
        role: m.role,
        content: [m.content, ...(m.receipts || [])].join("\n").slice(0, 8000),
      }));
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages,
        context: projectContext(state, id),
        today: localDay(),
      }),
    });
    const body = await response.json().catch(() => {
      throw new Error(
        "El servidor de chat no respondió. Vuelve a enviar tu mensaje.",
      );
    });
    if (!response.ok)
      throw new Error(body.error || "No se pudo enviar el mensaje.");
    const copy = structuredClone(state);
    const receipts = [];
    for (const action of body.actions) {
      if (viewActions.has(action.type)) views.push(action);
      else {
        receipts.push(applyRecordAction(copy, action));
        const fields = action.fields || action;
        if (fields.reportLabels?.kind)
          receipts.push("Actividad: " + fields.reportLabels.kind);
        if (fields.reportLabels?.section)
          receipts.push("Informe: " + fields.reportLabels.section);
        const indicators =
          copy.projects.find((p) => p.id === action.projectId)?.indicators ||
          [];
        for (const measure of fields.measures || []) {
          const indicator = indicators.find(
            (i) => i.id === measure.indicatorId,
          );
          if (indicator)
            receipts.push(
              indicator.id + " · " + measure.value + " " + indicator.unit,
            );
        }
      }
    }
    copy.conversations[id].push({
      role: "assistant",
      content: body.reply,
      receipts,
    });
    commit(copy);
  } catch (error) {
    views = [];
    state.drafts[id] = content;
    const reason =
      error instanceof TypeError || !navigator.onLine
        ? "No hay conexión con el servidor. El mensaje queda listo para reenviar."
        : error.name === "QuotaExceededError"
          ? "El dispositivo no tiene espacio para guardar el cambio."
          : error.message;
    state.conversations[id].push({
      role: "assistant",
      error: true,
      content: reason,
    });
    try {
      saveWorkspace(state);
    } catch {
      /* Draft remains available in the composer. */
    }
  } finally {
    pendingRequests.delete(id);
    render();
  }
  if (project.id === id && page === "Chat") {
    views.forEach(performView);
    focusComposer();
  }
}
app.addEventListener("submit", (event) => {
  if (event.target.id !== "chat-form") return;
  event.preventDefault();
  sendMessage(event.target.elements.message.value);
});
app.addEventListener("keydown", (event) => {
  if (
    event.target.name === "message" &&
    event.key === "Enter" &&
    !event.shiftKey &&
    !event.isComposing
  ) {
    event.preventDefault();
    event.target.form.requestSubmit();
  }
});
app.addEventListener("input", (event) => {
  if (event.target.name === "message")
    state.drafts[project.id] = event.target.value;
});
app.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button?.dataset.suggestion) {
    const suggestion = suggestions(project, localDay()).find(
      (s) => s.id === button.dataset.suggestion,
    );
    if (suggestion) sendMessage(suggestion.prompt);
  }
  if (button?.id !== "chat-mic") return;
  if (listening) return stopDictation();
  const id = project.id;
  const prefix = (state.drafts[id] || "").trimEnd();
  listening = true;
  voiceNotice = "Escuchando…";
  render();
  startDictation(
    (segments) => {
      const words = segments.flatMap(({text, final}) =>
        text.split(/\s+/).filter(Boolean).map(word => ({word, final})));
      const draft = [prefix, ...words.map(token => token.word)].filter(Boolean).join(" ").slice(0, 8000);
      state.drafts[id] = draft;
      if (project.id !== id || page !== "Chat") return;
      document.querySelector("#field-message").value = draft;
      const stream = document.querySelector(".voice-words");
      if (!stream) return;
      words.forEach(({word, final}, index) => {
        let token = stream.children[index];
        if (!token) {
          token = document.createElement("span");
          token.className = "voice-token";
          stream.append(token);
        }
        const text = (prefix || index ? " " : "") + word;
        if (token.textContent !== text) token.textContent = text;
        token.classList.toggle("confirmed", final);
      });
      while (stream.children.length > words.length) stream.lastElementChild.remove();
      stream.parentElement.scrollTop = stream.parentElement.scrollHeight;
    },
    (notice) => {
      listening = false;
      voiceNotice = notice;
      if (project.id === id && page === "Chat") {
        render();
        focusComposer();
      }
    },
  );
});
render();

app.addEventListener("submit", async (event) => {
  const form = event.target;
  if (form.id !== "technical-report-form") return;
  event.preventDefault();
  const { startDate, endDate } = Object.fromEntries(new FormData(form));
  if (startDate > endDate) {
    notify("La fecha final debe ser posterior o igual a la inicial.");
    return;
  }
  const preview = document.querySelector("#technical-report-preview");
  preview.innerHTML = renderReportPreview(project, startDate, endDate);
  if (event.submitter?.value === "download") {
    try {
      await downloadTechnicalReport(project, startDate, endDate);
    } catch {
      notify("No se pudo generar el documento Word.");
    }
  }
});
