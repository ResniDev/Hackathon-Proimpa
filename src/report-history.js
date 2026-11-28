import { dateLabel } from "./report-model.js";

export function renderHistory() {
  return `<section class="card report-builder history-panel">
    <form class="history-access report-form" hidden>
      <label>Clave o enlace privado del historial<input type="password" required autocomplete="off"></label>
      <button class="button primary">Abrir historial</button>
    </form>
    <form class="history-filters report-form" hidden>
      <label>Inicio del informe<input type="date" name="start"></label>
      <label>Fin del informe<input type="date" name="end"></label>
      <label><span>Proyectos</span><select name="scope"><option value="current">Proyecto seleccionado</option><option value="all">Todos los proyectos</option></select></label>
      <button class="button secondary" type="reset">Restablecer</button>
    </form>
    <p role="status"></p><button class="button secondary history-retry" hidden>Volver a cargar</button>
    <div class="history-list"></div>
  </section>`;
}
const storageKey = "proinpa.history.access";
export function mountHistory(project, projects) {
  const root = document.querySelector(".history-panel");
  const access = root.querySelector(".history-access");
  const filters = root.querySelector(".history-filters");
  const status = root.querySelector("[role=status]");
  const retry = root.querySelector(".history-retry");
  const list = root.querySelector(".history-list");
  const controller = new AbortController();
  const fragment = new URLSearchParams(location.hash.slice(1));
  let key = fragment.get("acceso") || localStorage.getItem(storageKey);
  if (fragment.has("acceso")) history.replaceState(null, "", location.pathname + location.search);
  const records = [];
  function element(tag, value) {
    const node = document.createElement(tag);
    node.textContent = value;
    return node;
  }
  function display() {
    const {start, end, scope} = Object.fromEntries(new FormData(filters));
    const shown = records.filter(r => (scope === "all" || r.projectId === project.id)
      && (!start || r.start === start) && (!end || r.end === end));
    list.replaceChildren();
    status.textContent = shown.length ? `${shown.length} ${shown.length === 1 ? "informe" : "informes"}` : "Sin informes para esta selección.";
    for (const record of shown) {
      const article = document.createElement("article");
      const info = document.createElement("div");
      info.append(element("small", projects.find(p => p.id === record.projectId)?.name || "Proyecto sin identificar"));
      info.append(element("h3", record.start && record.end ? dateLabel(record.start) + " al " + dateLabel(record.end) : "Período sin identificar"));
      info.append(element("small", record.createdAt ? "Generado el " + new Date(record.createdAt).toLocaleString("es-BO", { timeZone:"America/La_Paz" }) : "Edición publicada"));
      const actions = document.createElement("div");
      actions.className = "report-form-actions";
      const open = element("a", "Abrir PDF");
      open.href = record.path;
      open.target = "_blank";
      open.rel = "noopener";
      open.className = "button primary";
      const copy = element("button", "Copiar enlace");
      copy.className = "button secondary";
      copy.onclick = async () => {
        try { await navigator.clipboard.writeText(open.href); status.textContent = "Enlace copiado"; }
        catch { window.prompt("Copia el enlace del PDF", open.href); }
      };
      actions.append(open, copy);
      article.append(info, actions);
      list.append(article);
    }
  }
  async function reload() {
    access.hidden = Boolean(key);
    retry.hidden = true;
    filters.hidden = true;
    list.replaceChildren();
    if (!key) { status.textContent = "Abre el enlace privado del historial en este dispositivo."; return; }
    status.textContent = "Cargando informes…";
    try {
      const result = [];
      let cursor;
      do {
        const params = new URLSearchParams({history:"1"});
        if (cursor) params.set("cursor", cursor);
        const response = await fetch("/api/reports?" + params, {
          headers: { Authorization: "Bearer " + key }, signal: controller.signal,
        });
        if (response.status === 401) {
          localStorage.removeItem(storageKey); access.hidden = false;
          status.textContent = "Revisa la clave de acceso al historial."; return;
        }
        if (!response.ok) throw new Error();
        const data = await response.json();
        result.push(...data.reports);
        cursor = data.cursor;
      } while (cursor);
      localStorage.setItem(storageKey, key);
      records.length = 0;
      records.push(...result.sort((a,b) => (b.createdAt || "").localeCompare(a.createdAt || "")));
      filters.hidden = false;
      display();
    } catch {
      if (controller.signal.aborted) return;
      status.textContent = "No se pudo cargar el historial.";
      retry.hidden = false;
    }
  }
  access.onsubmit = event => {
    event.preventDefault();
    const input = access.querySelector("input");
    key = input.value.trim();
    if (key.includes("#")) key = new URLSearchParams(key.split("#")[1]).get("acceso");
    input.value = "";
    void reload();
  };
  filters.onchange = display;
  filters.onsubmit = e => e.preventDefault();
  filters.onreset = () => queueMicrotask(display);
  retry.onclick = reload;
  void reload();
  return () => controller.abort();
}
