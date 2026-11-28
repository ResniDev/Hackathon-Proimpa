# Cuaderno de campo de PROINPA

Aplicación para el reto de información de campo digital. El asistente usa la agenda, las visitas y la matriz del proyecto seleccionado para preparar salidas, registrar trabajo y generar informes.

## Ejecutar

Usa una versión de Node compatible con Vite 8. Ejecuta `npm ci` y crea un archivo `.env.local` con `DEEPSEEK_API_KEY` y `OPENAI_API_KEY`. Ejecuta `npm run dev` y abre la dirección que muestra Vite. Para probar la versión compilada, ejecuta `npm run build` y luego `npm run preview`.

El servidor usa OpenAI Decisions con `gpt-6-luna` para identificar qué herramientas corresponden al pedido y DeepSeek Flash para conversar y solicitar acciones. Si el clasificador no está disponible, Flash recibe todas las herramientas. En Vercel, configura ambas claves como variables del servidor.

## Recorrido de demostración

1. Abre el asistente en Altiplano Sur. Selecciona **Preparar esta salida** para revisar los antecedentes de la próxima visita.
2. Escribe o dicta «Registra hoy una visita de tres horas en Chita. Revisé la cobertura de la parcela demostrativa de A1.1». Revisa el texto dictado antes de enviarlo.
3. Abre **Visitas** y **Actividades** para ver el registro y el cambio de avance. En **Informes** puedes descargar la hoja de tiempo o el informe de viaje en CSV.
4. Pide «Programa una revisión de parcela A1.1 en Chita para el viernes con Mateo Rojas». La salida aparece en la agenda del resumen.

Los proyectos comienzan con registros de demostración. Los cambios y el historial de cada proyecto se guardan en el navegador de ese dispositivo. El dictado usa reconocimiento de voz en español de Bolivia cuando el navegador lo ofrece. El chat necesita conexión. Una visita manual se puede guardar como borrador mientras la aplicación está abierta e incorporarse después a los informes.
