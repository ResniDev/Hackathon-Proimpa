const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
export const voiceAvailable = Boolean(Recognition);
let active;
export function stopDictation() {
  if (!active) return;
  const session = active;
  active = undefined;
  session.recognition.abort();
  session.done("");
}
export function startDictation(onText, onEnd) {
  stopDictation();
  if (!Recognition)
    return onEnd("Puedes usar el dictado del teclado de tu dispositivo.");
  const recognition = new Recognition();
  recognition.lang = "es-BO";
  recognition.continuous = true;
  recognition.interimResults = true;
  active = { recognition, done: onEnd };
  recognition.onresult = (event) => {
    if (active?.recognition !== recognition) return;
    const segments = Array.from(event.results, result => ({
      text: result[0].transcript.trim(), final: result.isFinal,
    }));
    onText(segments);
  };
  const finish = (message) => {
    if (active?.recognition !== recognition) return;
    active = undefined;
    onEnd(message);
  };
  recognition.onerror = (event) =>
    finish(
      {
        "not-allowed": "Habilita el permiso de micrófono para dictar.",
        "audio-capture": "Conecta un micrófono para dictar.",
        network: "No se pudo conectar el dictado. Puedes escribir el mensaje.",
        "no-speech": "No se escuchó voz. Intenta dictar otra vez.",
      }[event.error] || "El dictado se interrumpió.",
    );
  recognition.onend = () => finish("");
  try {
    recognition.start();
  } catch {
    finish("No se pudo iniciar el micrófono.");
  }
}
