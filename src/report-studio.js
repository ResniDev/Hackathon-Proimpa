import { renderReportPreview } from "./technical-report.js";

export function mountReportStudio(project, period) {
  const form = document.querySelector("#technical-report-form");
  const status = document.querySelector(".report-process");
  const message = status.querySelector("output");
  const preview = document.querySelector("#technical-report-preview");
  const link = document.querySelector("#current-pdf");
  const shared = document.querySelector("#shared-pdf");
  const copy = document.querySelector("#copy-report");
  const retry = document.querySelector("#retry-report");
  let worker, url, controller;
  async function publish(start, end, signal) {
    retry.hidden = true;
    message.textContent = "Publicando el PDF…";
    try {
      const visits = project.visits.filter(v => v.status === "Synced" && v.date >= start && v.date <= end)
        .map(({ id, title, date, place, notes, risks, reportLabels, measures, status }) =>
          ({ id, title, date, place, notes, risks, reportLabels, measures, status }));
      const upcoming = project.upcoming.filter(item => item.date > end);
      const response = await fetch("/api/reports", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal,
        body: JSON.stringify({ projectId: project.id, start, end, visits, upcoming }),
      });
      if (!response.ok) throw new Error();
      const { path } = await response.json();
      if (signal.aborted) return;
      shared.href = path;
      shared.hidden = copy.hidden = false;
      link.href = path;
      message.textContent = "PDF listo para compartir";
    } catch {
      if (signal.aborted) return;
      message.textContent = "PDF disponible en este dispositivo. Error al publicar el enlace.";
      retry.hidden = false;
      retry.onclick = () => publish(start, end, signal);
    }
  }
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(shared.href);
      message.textContent = "Enlace copiado";
    } catch { window.prompt("Copia el enlace del informe", shared.href); }
  };
  function clear() {
    controller?.abort();
    shared.hidden = copy.hidden = retry.hidden = true;
    shared.removeAttribute("href");
    worker?.terminate();
    if (url) URL.revokeObjectURL(url);
    url = null;
    link.hidden = true;
    link.removeAttribute("href");
    status.removeAttribute("data-working");
  }
  function generate() {
    clear();
    const { startDate: start, endDate: end } = Object.fromEntries(new FormData(form));
    if (!start || !end || start > end) {
      preview.replaceChildren();
      message.textContent = "Revisa las fechas del período.";
      return;
    }
    status.setAttribute("data-working", "");
    message.textContent = "Preparando el informe…";
    preview.innerHTML = renderReportPreview(project, start, end);
    worker = new Worker(new URL("./report-worker.js", import.meta.url), { type: "module" });
    function failed() {
      clear();
      message.textContent = "No se pudo generar el PDF.";
    }
    controller = new AbortController();
    const { signal } = controller;
    worker.onerror = failed;
    worker.onmessage = ({ data }) => {
      if (signal.aborted) return;
      if (data.error) return failed();
      url = URL.createObjectURL(new Blob([data.bytes], { type: "application/pdf" }));
      link.href = url;
      link.download = `informe-${project.id}-${start}-${end}.pdf`;
      link.hidden = false;
      message.textContent = "PDF listo";
      status.removeAttribute("data-working");
      worker.terminate();
      void publish(start, end, signal);
    };
    worker.postMessage({ project: { ...project, visits: project.visits.map(({ evidence, ...visit }) => visit) }, start, end });
  }
  if (period?.start && period?.end) {
    form.elements.startDate.value = period.start;
    form.elements.endDate.value = period.end;
  }
  form.addEventListener("change", generate);
  generate();
  return clear;
}
