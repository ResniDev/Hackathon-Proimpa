import "./fleet-screen.css";
import { simulatedTrack } from "./fleet-motion.js";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./fleet.css";
import { CARTO_DARK_BASE_TILE_URL, CARTO_DARK_LABELS_TILE_URL, CARTO_LIGHT_TILE_URL, CARTO_ATTRIBUTION } from "./cartoBasemap.js";
import { fleet, reminders } from "./fleet-data.js";
import { staff } from "./data.js";

const pending = new Map();
const decisionLabels = { approved:"Gasto aprobado", rejected:"Gasto rechazado", review:"Revisión solicitada", unavailable:"Decisión pendiente" };
const num = n => n.toLocaleString("es-BO",{maximumFractionDigits:1});
const distance = r => r.actual.slice(1).reduce((sum,p,i)=>sum+L.latLng(p).distanceTo(r.actual[i])/1000,0);
async function evaluate(record, today, retry) {
  const key = "proinpa:trip-analysis:"+JSON.stringify([today,record]);
  if (!retry) {
    try { const cached=JSON.parse(sessionStorage.getItem(key)); if(cached?.reply) return cached; } catch {}
  }
  if (!pending.has(key)) {
    pending.set(key, (async()=>{
      const response = await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({mode:"fleet-report",today,messages:[{role:"user",content:"Analizar gasto de viaje y pendientes."}],context:{projects:[record]}})});
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "No se pudo analizar el viaje.");
      try {sessionStorage.setItem(key,JSON.stringify(body));} catch {}
      return body;
    })().finally(()=>pending.delete(key)));
  }
  return pending.get(key);
}

export function mountFleet(root, project, today, esc, icon, refresh, projects) {
  const routes = fleet(project);
  if(!routes.length){root.textContent="Este proyecto todavía no tiene recorridos.";return;}
  const notices = reminders(project,today);
  const q = s=>root.querySelector(s);
  const trips = projects.flatMap(p=>[
    ...fleet(p).map((r,i)=>({project:p.name,projectId:p.id,index:i,title:r.base+" → "+r.destination,date:today,lead:r.lead,state:"Muestra",id:r.id})),
    ...p.visits.map(v=>({project:p.name,title:v.title,date:v.date,lead:v.lead,state:"Registrado",id:v.id})),
    ...p.upcoming.map(v=>({project:p.name,title:v.title,date:v.date,lead:v.lead,state:"Programado",id:v.id})),
  ]).sort((a,b)=>b.date.localeCompare(a.date));
  root.innerHTML=`<div class="mission"><section class="terrain" aria-label="Seguimiento de rutas">
    <div class="fleet-map"></div><button class="atlas-menu" aria-label="Navegación principal" aria-expanded="false">${icon("list")}</button><div class="terrain-shade"></div>
    <header class="map-title"><div class="signal">${icon("radio")} TELEMETRÍA SIMULADA</div><h1>Control de rutas<span>.</span></h1><p>${esc(project.location)} <i></i> ${routes.length} unidades de demostración</p></header>
    <div class="map-tools"><button data-play aria-label="Pausar simulación">Ⅱ</button><button data-theme title="Cambiar capa del mapa">${icon("layers")} <span>Satélite</span></button><button data-fit aria-label="Centrar flota" title="Centrar flota">${icon("crosshair")}</button></div>
    <div class="map-card"><div class="telemetry"></div><button class="route-outcome" data-outcome hidden></button></div><aside class="incident" hidden aria-live="polite"><button type="button" data-dismiss-event aria-label="Cerrar alerta">×</button><small>ALERTA DE FLOTA</small><strong></strong><p class="incident-state"></p><div class="incident-report"></div><button data-retry-event hidden>Reintentar análisis</button></aside><div class="map-key"><i></i> Recorrido <b></b> Planificado</div></section>
    <div class="atlas-actions"><button data-vehicle aria-expanded="true" aria-controls="vehicle-dock">${icon("truck")} Flota <b>${routes.length}</b></button><button data-brief>${icon("file-text")} Parte de campo</button></div>
    <aside class="vehicle-dock" id="vehicle-dock"><div class="dock-label"><span>UNIDAD SELECCIONADA</span>${icon("truck")}</div>
    <div class="vehicle-title"><h2>Van de campo</h2><b class="unit-id"></b></div><img class="field-van" src="/campo-van.webp" alt="Van blanca de campo con identificación PROINPA">
    <div class="trip-strip"></div><ol class="dispatch-feed" aria-label="Bitácora del recorrido"></ol><details class="manifest"><summary>${icon("users")} A bordo <span></span></summary><div></div></details>
    <div class="list-heading"><h3>Recorridos de muestra</h3><button data-trips>Ver todos ${icon("list")}</button></div>
    <div class="route-list">${routes.map((r,i)=>`<button data-route="${i}"><span><small>${r.id}</small><strong>${r.base} → ${r.destination}</strong></span><b>${num(distance(r))} km</b></button>`).join("")}</div>
    </aside></div>
    <dialog class="fleet-brief"><div class="list-heading"><h2>Parte de campo</h2><button data-close-brief aria-label="Cerrar parte">×</button></div><div class="fleet-bottom"><section><h2>${icon("sparkles")} Control de gastos</h2><div class="fuel-case"></div><p class="decision" role="status"></p><details class="report-details"><summary>Parte de campo</summary><p class="fleet-report"></p></details><button class="retry" data-analysis>Volver a analizar</button></section>
    <section><h2>${icon("calendar-days")} Recordatorios <small>${notices.length}</small></h2>${notices.map(n=>`<article class="due-row"><span>${esc(n.label)}</span><b>${esc(n.title)}</b><small>${esc(n.owner)} · ${esc(n.date)}</small></article>`).join("") || "<p>Sin pendientes esta semana.</p>"}</section></div></dialog>
    <dialog class="trip-directory"><div class="list-heading"><h2>Todos los viajes</h2><button data-close aria-label="Cerrar">${icon("x")}</button></div><label>Estado <select data-filter><option>Todos</option><option>Muestra</option><option>En curso</option><option>En pausa</option><option>Registrado</option><option>Programado</option><option>Finalizado</option></select></label><div class="trip-rows"></div></dialog>`;
  const map=L.map(q(".fleet-map"),{zoomControl:false,zoomSnap:.25,scrollWheelZoom:false});
  L.control.zoom({position:"bottomright"}).addTo(map);
  const satellite=L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",{maxZoom:19,attribution:"Imagery © Esri, Maxar, Earthstar Geographics",className:"satellite-tiles"});
  const layers=[satellite,L.layerGroup([L.tileLayer(CARTO_DARK_BASE_TILE_URL,{attribution:CARTO_ATTRIBUTION}),L.tileLayer(CARTO_DARK_LABELS_TILE_URL)]),L.tileLayer(CARTO_LIGHT_TILE_URL,{attribution:CARTO_ATTRIBUTION})];
  layers[0].addTo(map);
  let layer=0, current=0, generation=0, disposed=false;
  q("[data-theme]").onclick=()=>{map.removeLayer(layers[layer]);layer=(layer+1)%layers.length;layers[layer].addTo(map);q("[data-theme] span").textContent=["Satélite","Oscuro","Claro"][layer];};
  const mobile=window.matchMedia("(max-width: 760px)");
  const dock=q(".vehicle-dock"), vehicle=q("[data-vehicle]"), menu=q(".atlas-menu");
  const app=root.closest("#app");
  function setMenu(open){
    app.classList.toggle("atlas-nav-open",open);
    menu.setAttribute("aria-expanded",String(open));
  }
  menu.onclick=()=>setMenu(menu.getAttribute("aria-expanded")!=="true");
  const fit=points=>map.fitBounds(L.latLngBounds(points),{
    paddingTopLeft:[mobile.matches?32:70,mobile.matches?142:120],
    paddingBottomRight:[mobile.matches || dock.hidden?42:dock.offsetWidth+75,mobile.matches?125:110],
    animate:false,maxZoom:13
  });
  const zoomAll=()=>fit(routes.flatMap(r=>r.actual.concat(r.planned)));
  function setDock(open){
    dock.hidden=!open;
    vehicle.setAttribute("aria-expanded",String(open));
    if(!mobile.matches)zoomAll();
  }
  vehicle.onclick=()=>setDock(dock.hidden);
  const syncDock=()=>setDock(!mobile.matches);
  mobile.addEventListener("change",syncDock);
  syncDock();
  const brief=q(".fleet-brief");
  q("[data-brief]").onclick=()=>brief.showModal();
  q("[data-close-brief]").onclick=()=>brief.close();
  const completed=new Set();
  q("[data-outcome]").onclick=()=>{brief.showModal();q(".report-details").open=true;q(".report-details summary").focus();};
  function closeOverlays(event){
    if(event.key==="Escape" && !root.querySelector("dialog[open]")){
      setMenu(false);
      if(mobile.matches)setDock(false);
    }
  }
  document.addEventListener("keydown",closeOverlays);
  const traces=routes.map((r,i)=>{
    L.polyline(r.planned,{color:"#faf6dc",weight:3,dashArray:"4 8",opacity:.85}).addTo(map);
    const halo=L.polyline(r.actual,{weight:11,opacity:.22}).addTo(map);
    const line=L.polyline(r.actual,{weight:4}).addTo(map);
    L.circleMarker(r.planned.at(-1),{radius:4,color:"#fff",fillColor:"#534c35",fillOpacity:1}).addTo(map);
    const marker=L.marker(r.actual.at(-1),{title:r.id,icon:L.divIcon({className:"fleet-marker",iconSize:[32,32],html:icon("navigation")})}).addTo(map)
      .bindTooltip(r.id,{permanent:true,direction:"top",offset:[0,-16],className:"unit-tag"}).on("click",()=>select(i,true));
    return {halo,line,marker};
  });
  q("[data-fit]").onclick=zoomAll;
  function showTrips(){
    const filter=q("[data-filter]").value;
    trips.forEach(t=>{if(t.projectId===project.id) t.state=completed.has(t.id)?"Finalizado":playing?"En curso":"En pausa";});
    q(".trip-rows").innerHTML=trips.filter(t=>filter==="Todos"||filter===t.state).map(t=>`<article><small>${esc(t.state)} · ${esc(t.id)} · ${esc(t.date)}</small><b>${esc(t.title)}</b><span>${esc(t.project)} · ${esc(t.lead)}</span></article>`).join("") || "<p>Sin viajes en este estado.</p>";
  }
  q("[data-trips]").onclick=()=>{showTrips();q(".trip-directory").showModal();};q("[data-close]").onclick=()=>q(".trip-directory").close();q("[data-filter]").onchange=showTrips;
  function recordFor(r, detour, km) {
    return {project:project.name,simulated:true,unit:r.id,operator:r.lead,destination:r.destination,km:Number(km.toFixed(1)),detour,liters:r.liters,expectedLiters:r.expected,reminders:notices};
  }
  async function analyze(retry=false){
    q(".event-decision")?.remove();
    const version=++generation, r=routes[current];
    const record=recordFor(r, incidents.has(current), samples[current].meters / 1000);
    q(".decision").textContent="Contrastando el gasto con el recorrido…";q(".fleet-report").textContent="Generando informe…";q("[data-analysis]").disabled=true;
    try{
      const result=await evaluate(record,today,retry);
      if(version!==generation)return;
      q(".decision").textContent=decisionLabels[result.decision] || "Decisión pendiente";
      q(".decision").dataset.state=result.decision;
      q("[data-outcome]").textContent=(decisionLabels[result.decision] || "Decisión pendiente")+" · Ver parte ↗";
      q("[data-outcome]").hidden=false;
      q(".dispatch-feed").insertAdjacentHTML("beforeend",`<li class="event-decision"><b>Control de gasto</b><span>${esc(decisionLabels[result.decision] || "Revisión pendiente")}</span></li>`);
      q(".fleet-report").textContent=result.reply.replace(/\*\*/g,"");
    }catch(error){
      if(version!==generation)return;
      q(".decision").textContent="Revisión pendiente";q(".fleet-report").textContent=error.message;
    }finally{if(version===generation)q("[data-analysis]").disabled=false;}
  }
  function select(i,focus){
    current=i;const r=routes[i];
    const passenger=staff.find((name,j)=>name!==r.lead && j>=i%2) || staff.find(n=>n!==r.lead);
    root.querySelectorAll("[data-route]").forEach((b,j)=>b.setAttribute("aria-pressed",String(j===i)));
    traces.forEach(({line,halo,marker},j)=>{const color=j===i?"#ffbd48":"#dadac8";line.setStyle({color,opacity:j===i?1:.7});halo.setStyle({color});marker.getElement().classList.toggle("active",j===i);});
    q(".unit-id").textContent=r.id;
    q(".manifest summary span").textContent="02";q(".manifest div").innerHTML=`<p><b>${esc(r.lead)}</b> · Operador</p><p><b>${esc(passenger)}</b> · Técnico de campo</p>`;
    q(".telemetry").innerHTML=`<small><i></i>${r.id}</small><strong>${esc(r.destination)}</strong><span>Desde ${esc(r.base)} <b></b></span>`;
    q(".trip-strip").innerHTML=`<div><span>Recorrido actual</span><b></b></div><div class="trip-track"><i></i><b>➤</b><i></i></div><div><strong>${esc(r.base)}</strong><strong>${esc(r.destination)}</strong></div>`;
    q(".fuel-case").textContent=r.id+" · "+num(r.liters)+" L registrados / "+num(r.expected)+" L previstos.";
    q("[data-outcome]").hidden=true;
    q(".dispatch-feed").innerHTML=`<li><b>08:00</b><span>Salida desde ${esc(r.base)}</span></li>`;
    void analyze();if(focus)fit(r.actual.concat(r.planned));
  }
  root.querySelectorAll("[data-route]").forEach(b=>b.onclick=()=>select(Number(b.dataset.route),true));
  q("[data-analysis]").onclick=()=>void analyze(true);
  const tracks=routes.map(simulatedTrack);
  const samples=tracks.map(track=>track(0));
  const incidents=new Map();
  const play=q("[data-play]");
  let elapsed=0, playing=true, lastTick=performance.now(), latestIncident;
  async function reportIncident(index, retry=false) {
    const event=incidents.get(index);
    const r=routes[index];
    const panel=q(".incident");
    latestIncident=index;
    panel.hidden=false;
    panel.querySelector("strong").textContent=r.id+" · Desvío hacia "+r.destination;
    panel.querySelector(".incident-state").textContent="Evaluando con Decisions…";
    panel.querySelector(".incident-report").textContent="Distancia al trazado: "+Math.round(event.separation)+" m. Preparando informe.";
    q("[data-retry-event]").hidden=true;
    try {
      const result=await evaluate(event.record,today,retry);
      if(disposed || latestIncident!==index || incidents.get(index)!==event)return;
      panel.querySelector(".incident-state").textContent=decisionLabels[result.decision] || "Decisión pendiente";
      panel.querySelector(".incident-report").textContent=result.reply.replace(/\*\*/g,"");
      q("[data-retry-event]").hidden=result.decision!=="unavailable";
      if(current===index) {
        generation++;
        q("[data-outcome]").textContent=(decisionLabels[result.decision] || "Revisión pendiente")+" · Ver parte ↗";
        q("[data-outcome]").hidden=false;
        q(".event-decision")?.remove();
        q(".dispatch-feed").insertAdjacentHTML("beforeend", `<li class="event-decision"><b>Desvío</b><span>${esc(decisionLabels[result.decision] || "Revisión pendiente")}</span></li>`);
        q(".decision").dataset.state=result.decision;
        q(".decision").textContent=panel.querySelector(".incident-state").textContent;
        q(".fleet-report").textContent=panel.querySelector(".incident-report").textContent;
        q("[data-analysis]").disabled=false;
      }
    } catch(error) {
      if(disposed || latestIncident!==index || incidents.get(index)!==event)return;
      panel.querySelector(".incident-state").textContent="Análisis pendiente";
      panel.querySelector(".incident-report").textContent=error.message;
      q("[data-retry-event]").hidden=false;
    }
  }
  q("[data-dismiss-event]").onclick=()=>{q(".incident").hidden=true;};
  q("[data-retry-event]").onclick=()=>reportIncident(latestIncident,true);
  function paint() {
    tracks.forEach((track,i)=>{
      const sample=track(elapsed), trace=traces[i];
      samples[i]=sample;
      trace.marker.setLatLng(sample.point);
      trace.line.setLatLngs(sample.trail);
      trace.halo.setLatLngs(sample.trail);
      const item=q('[data-route="'+i+'"]');
      item.querySelector("b").textContent=num(sample.meters/1000)+" km";
      if(sample.separation>250 && !incidents.has(i)) {
        incidents.set(i,{separation:sample.separation,record:recordFor(routes[i],true,sample.meters/1000)});
        item.classList.add("has-incident");
        trace.marker.getElement().classList.add("has-incident");
        if(current===i)q(".fuel-case").textContent=routes[i].id+" · Desvío registrado. "+num(routes[i].liters)+" L registrados / "+num(routes[i].expected)+" L previstos.";
        void reportIncident(i);
      }
      if(sample.fraction===1)completed.add(routes[i].id);
      if(current!==i)return;
      const km=num(sample.meters/1000)+" km";
      q(".trip-strip b").textContent=km;
      q(".trip-track").style.setProperty("--progress",sample.fraction*100+"%");
      q(".map-card b").textContent="↗ "+km;
      q(".map-card small").innerHTML="<i></i>"+routes[i].id+" · "+(sample.fraction===1?"EN DESTINO":incidents.has(i)?"DESVÍO REGISTRADO":"EN RUTA");
    });
  }
  function setPlayback(value) {
    playing=value;
    const ended=samples.every(s=>s.fraction===1);
    play.textContent=ended?"↻":playing?"Ⅱ":"▶";
    play.setAttribute("aria-label",ended?"Repetir simulación":playing?"Pausar simulación":"Reanudar simulación");
    play.title=play.getAttribute("aria-label");
    lastTick=performance.now();
  }
  play.onclick=()=>{
    if(samples.every(s=>s.fraction===1)) {
      elapsed=0; completed.clear();incidents.clear();latestIncident=undefined;q(".incident").hidden=true;
      root.querySelectorAll(".has-incident").forEach(el=>el.classList.remove("has-incident"));
      paint();select(current,false);
    }
    setPlayback(!playing);
  };
  zoomAll();select(current,false);paint();refresh();setPlayback(true);
  const timer=setInterval(()=>{
    const now=performance.now();
    if(playing && !document.hidden){
      elapsed+=(now-lastTick)/1000;
      paint();
      if(samples.every(s=>s.fraction===1))setPlayback(false);
    }
    lastTick=now;
  },180);
  const observer=new ResizeObserver(()=>map.invalidateSize());observer.observe(map.getContainer());
  return ()=>{setMenu(false);mobile.removeEventListener("change",syncDock);document.removeEventListener("keydown",closeOverlays);disposed=true;clearInterval(timer);generation++;observer.disconnect();map.remove();};
}

