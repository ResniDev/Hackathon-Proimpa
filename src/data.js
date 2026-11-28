import { mercados } from "./mercados.js";
export const projects = [
  {
    id: "altiplano",
    name: "Altiplano Sur",
    title: "Quinua regenerativa",
    location: "Uyuni, Potosí",
    description: "Seguimiento de parcelas y talleres con productores de quinua en el Altiplano Sur.",
    activities: [
      { code: "A1.1", name: "Monitorear parcelas demostrativas", complete: 7, target: 10 },
      { code: "A1.2", name: "Realizar talleres con productores", complete: 4, target: 6 },
      { code: "A2.1", name: "Documentar evidencias y resultados", complete: 3, target: 4 },
    ],
    visits: [
      { id: "FV-024", date: "2026-11-25", title: "Evaluación de cobertura del suelo", place: "Chita, Uyuni", activity: "A1.1", lead: "Sofia Vargas", hours: 6, status: "Synced", notes: "Se evaluó la cobertura del suelo en las parcelas demostrativas." },
      { id: "FV-023", date: "2026-11-21", title: "Seguimiento al taller de productores", place: "Chacala, Uyuni", activity: "A1.2", lead: "Mateo Rojas", hours: 4, status: "Synced", notes: "Se revisaron los comentarios de los productores y se acordó otra visita." },
      { id: "FV-022", date: "2026-11-18", title: "Visita a parcela demostrativa", place: "Colchani, Uyuni", activity: "A2.1", lead: "Sofia Vargas", hours: 5.5, status: "Synced", notes: "Se recogieron observaciones para el informe mensual." },
    ],
    upcoming: [
      { id: "AG-01", date: "2026-11-30", activity: "A1.1", title: "Revisión de parcela demostrativa", place: "Chacala, Uyuni", lead: "Sofia Vargas" },
      { id: "AG-02", date: "2026-12-03", activity: "A1.2", title: "Taller de productores", place: "Chita, Uyuni", lead: "Mateo Rojas" },
    ],
  },
  {
    id: "valleys",
    name: "Valles de Cochabamba",
    title: "Manejo de suelos y agua",
    location: "Colomi, Cochabamba",
    description: "Visitas de cuenca, reuniones con productores y registro de evidencias en los valles.",
    activities: [
      { code: "B1.1", name: "Visitar puntos de monitoreo de cuenca", complete: 4, target: 8 },
      { code: "B1.2", name: "Realizar reuniones de planificación comunal", complete: 3, target: 4 },
      { code: "B2.1", name: "Documentar evidencias y resultados", complete: 2, target: 4 },
    ],
    visits: [
      { id: "FV-018", date: "2026-11-24", title: "Recorrido de monitoreo de cuenca", place: "Colomi", activity: "B1.1", lead: "Elena Flores", hours: 6, status: "Synced", notes: "Se visitaron los puntos de monitoreo y se acordaron los próximos pasos con el equipo." },
      { id: "FV-016", date: "2026-11-19", title: "Reunión de planificación comunal", place: "Tablas Monte", activity: "B1.2", lead: "Elena Flores", hours: 4, status: "Synced", notes: "Se registraron las prioridades de la comunidad para la próxima salida." },
    ],
    upcoming: [
      { id: "AG-03", date: "2026-12-02", activity: "B1.1", title: "Inspección de cuenca", place: "Colomi", lead: "Elena Flores" },
    ],
  },
  mercados,
];

export const staff = ["Sofia Vargas", "Mateo Rojas", "Elena Flores"];
