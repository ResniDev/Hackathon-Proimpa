import "./field-chat.css";

const escapeHtml = (value = "") =>
  String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ],
  );
const icon = (name) => {
  const paths = {
    sparkle:
      '<path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3Z"/><path d="m19 15 .7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7L19 15Z"/>',
    arrow: '<path d="M5 12h14M14 7l5 5-5 5"/>',
    send: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
    pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    leaf: '<path d="M20 4c-8 0-14 3-14 10a6 6 0 0 0 6 6c7 0 10-6 8-16Z"/><path d="M4 21c2-5 5-8 10-11"/>',
    mic: '<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3m-3 0h6"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ""}</svg>`;
};

export function renderFieldChat({
  project,
  messages = [],
  suggestions = [],
  busy = false,
  today = "",
  draft = "",
  listening = false,
  voiceAvailable = false,
  voiceNotice = "",
}) {
  const hasMessages = messages.length > 0;
  const formatDay = (date) =>
    date && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? new Intl.DateTimeFormat("es-BO", {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        }).format(new Date(date + "T00:00:00Z"))
      : date;
  const next = [...(project.upcoming || [])]
    .filter((item) => !today || item.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const recent =
    next &&
    [...(project.visits || [])]
      .filter(
        (visit) =>
          visit.place?.trim().toLocaleLowerCase("es") ===
          next.place?.trim().toLocaleLowerCase("es"),
      )
      .sort((a, b) => b.date.localeCompare(a.date))[0];
  const records = project.visits.filter(v => v.status === "Synced");
  const links = [
    ["Activities", project.indicators ? "Indicadores" : "Actividades", (project.indicators || project.activities).length],
    ["Field visits","Visitas registradas",records.length],
    ["Fleet","Rutas de campo",null]
  ];
  return `<section class="field-chat" aria-label="Asistente de campo">
    <header class="campo-cover"><div class="campo-cover-text"><div class="cover-date">${escapeHtml(formatDay(today))}</div><h1>Cuaderno de campo</h1><p>${icon("pin")}${escapeHtml(project.location)}</p></div></header>
    <div class="campo-grid"><div class="field-chat-main"><div class="convo-title"><h2>Asistente de campo</h2><button type="button" data-log>Registrar visita <span aria-hidden="true">＋</span></button></div>
      <div class="field-conversation" aria-live="polite" aria-label="Conversación">
        ${
          hasMessages
            ? `<div class="field-thread">${messages
                .map(
                  (
                    message,
                  ) => `<article class="field-message ${message.role === "user" ? "is-user" : "is-assistant"} ${message.error ? "is-error" : ""}">
          <div class="field-message-avatar">${message.role === "user" ? "SV" : '<span class="weave-mark" aria-hidden="true"></span>'}</div><div class="field-message-body"><div class="field-message-name">${message.role === "user" ? "Tú" : "Asistente de campo"}</div><div class="field-message-content">${escapeHtml(message.content)}</div>${message.receipts?.length ? `<div class="field-receipts">${message.receipts.map((receipt) => `<span>${icon("check")}${escapeHtml(receipt)}</span>`).join("")}</div>` : ""}</div></article>`,
                )
                .join(
                  "",
                )}${busy ? '<div class="field-thinking"><span></span><span></span><span></span> Preparando respuesta</div>' : ""}</div>`
            : `<div class="field-welcome"><div class="field-welcome-icon">${'<span class="weave-mark" aria-hidden="true"></span>'}</div><div>${next ? `<strong>Próxima actividad: ${escapeHtml(next.title)}</strong><p>${escapeHtml(formatDay(next.date))} · ${escapeHtml(next.place)} · Responsable: ${escapeHtml(next.lead)}.</p>${recent ? `<p>Última visita en este lugar: ${escapeHtml(recent.title)}, el ${escapeHtml(formatDay(recent.date))}. ${escapeHtml(recent.notes || "")}</p>` : ""}${suggestions.find((s) => s.id === "next")?.title === "Preparar la próxima salida" ? '<button type="button" class="field-brief-action" data-suggestion="next">Preparar esta salida ' + icon("arrow") + "</button>" : ""}` : project.reportingPeriod ? `<strong>Informe de Mercados Inclusivos</strong><p>Para el cierre de enero a abril tienes ${project.observations.length} avances documentados. Puedes revisar sus fuentes y las metas por territorio antes de descargar el informe.</p><button class="field-brief-action" data-page="Reports">Preparar informe ${icon("arrow")}</button>` : `<strong>No hay actividades próximas programadas.</strong><p>Puedes consultar el proyecto o registrar una visita.</p>`}</div></div>`
        }
      </div>
      <form id="chat-form" class="field-composer"><label class="sr-only" for="field-message">Escribe un mensaje</label>${listening ? `<div class="voice-stream" role="status" aria-label="Transcripción en curso"><span class="voice-prefix">${escapeHtml(draft)}</span><span class="voice-words"></span></div>` : ""}<textarea ${listening ? "hidden" : ""} id="field-message" name="message" rows="2" maxlength="8000" ${listening ? "readonly" : ""} placeholder="¿Qué pasó en campo?" ${busy ? "disabled" : ""}>${escapeHtml(draft)}</textarea><div class="field-composer-bottom"><span>${escapeHtml(voiceNotice || (voiceAvailable ? "Dicta o escribe una nota" : "Dictado no disponible en este navegador. Puedes escribir tu mensaje."))}</span><div class="field-composer-actions"><button type="button" id="chat-mic" class="field-mic ${listening ? "is-listening" : ""}" aria-label="${listening ? "Detener dictado" : "Dictar mensaje"}" aria-pressed="${listening}" ${!voiceAvailable || busy ? "disabled" : ""}>${icon("mic")}<span>${listening ? "Detener" : "Dictar"}</span></button><button type="submit" aria-label="Enviar mensaje" ${busy ? "disabled" : ""}>${icon("send")}</button></div></div></form>
    </div>
    <aside class="field-context" aria-label="Contexto del proyecto"><section class="project-index"><div class="index-label">Proyecto</div><h2>${escapeHtml(project.title)}</h2><div class="project-links">${links.map(([page,title,count])=>`<button data-page="${page}"><span class="node"></span>${title}<span class="link-count">${count ?? "↗"}</span></button>`).join("")}</div></section>
    <section class="field-suggestions"><h3>Acciones sugeridas</h3>${suggestions.map(s=>`<button type="button" class="field-suggestion" data-suggestion="${escapeHtml(s.id)}" ${busy ? "disabled" : ""}><span><strong>${escapeHtml(s.title)}</strong><small>${escapeHtml(s.detail)}</small></span>${icon("arrow")}</button>`).join("")}</section></aside></div>
  </section>`;
}
