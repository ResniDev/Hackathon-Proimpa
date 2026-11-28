const areas = {
  altiplano: {
    base: "Uyuni", center: [-20.461, -66.823], closes: "2026-12-03",
    trips: [
      ["Colchani", [[-20.439,-66.833],[-20.401,-66.857],[-20.334,-66.89],[-20.301,-66.912]]],
      ["Chita", [[-20.424,-66.817],[-20.388,-66.809],[-20.337,-66.796],[-20.291,-66.775]]],
      ["Pulacayo", [[-20.457,-66.801],[-20.438,-66.775],[-20.417,-66.739],[-20.394,-66.703]]],
    ],
  },
  mercados: {
    base: "Samaipata", center: [-18.180,-63.876], closes: "2026-12-04",
    trips: [
      ["Mairana", [[-18.153,-63.891],[-18.140,-63.918],[-18.128,-63.943],[-18.119,-63.959]]],
      ["Mendiola", [[-18.174,-63.902],[-18.170,-63.925],[-18.162,-63.942],[-18.153,-63.956]]],
      ["El Fuerte", [[-18.178,-63.856],[-18.176,-63.841],[-18.175,-63.827],[-18.178,-63.820]]],
    ],
  },
  valleys: {
    base: "Colomi", center: [-17.338,-65.869], closes: "2026-11-25",
    trips: [
      ["Corani", [[-17.319,-65.895],[-17.294,-65.907],[-17.251,-65.907],[-17.227,-65.892]]],
      ["Aguirre", [[-17.348,-65.88],[-17.36,-65.902],[-17.372,-65.93],[-17.385,-65.947]]],
      ["Candelaria", [[-17.33,-65.852],[-17.317,-65.84],[-17.296,-65.827],[-17.281,-65.817]]],
    ],
  },
};
const colors = ["#79efb3","#ffba68","#87b8ff"];
export function fleet(project) {
  const area = areas[project.id];
  if (!area) return [];
  return area.trips.map(([destination, points], i) => {
    const planned = [area.center, ...points];
    const actual = [...planned];
    if (i === 1) {
      // Place a synthetic detour perpendicular to this leg in every region.
      const [start,end] = points;
      const lonScale = Math.cos(start[0] * Math.PI / 180);
      const north = end[0]-start[0], east = (end[1]-start[1])*lonScale;
      const length=Math.hypot(north,east);
      actual.splice(2,0,[(start[0]+end[0])/2 + .016*east/length,
        (start[1]+end[1])/2 - .016*north/length/lonScale]);
    }
    return {id: "MOV-0"+(i+1), destination, base: area.base, planned, actual, color: colors[i],
      lead: project.upcoming[i]?.lead || project.visits[i]?.lead || project.visits[0]?.lead || ["Elena Flores","Mateo Rojas","Sofia Vargas"][i],
      liters: [3.2,7.8,3.2][i], expected: [3.4,4.6,2.8][i], detour: i===1,
    };
  });
}
export function reminders(project, today) {
  const rows = [];
  function due(date, label, title, owner) {
    const days = Math.round((Date.parse(date)-Date.parse(today))/86400000);
    if (days <= 7) rows.push({date, label: days < 0 ? label+" en mora" : days===0 ? label+" vence hoy" : label+" por vencer", title, owner, days});
  }
  const close = project.endDate || areas[project.id]?.closes;
  if (close) due(close,"Proyecto",project.name,project.endDate ? "Cierre de proyecto" : "Cierre de ejemplo");
  for (const item of project.upcoming) due(item.date,"Visita",item.title,item.lead);
  const last = project.visits.filter(v=>v.status==="Synced").map(v=>v.date).sort().at(-1);
  if (!last || Date.parse(today)-Date.parse(last)>=3*86400000)
    rows.push({date:last || today,label:"Sin actualización",title:"Confirmar la última salida",owner:last ? "Último registro del equipo" : "Sin visitas registradas",days:0});
  return rows.sort((a,b)=>a.date.localeCompare(b.date));
}
