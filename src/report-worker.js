import { createReportPdf } from "./report-pdf.js";
self.onmessage = ({ data: { project, start, end } }) => {
  try {
    const bytes = createReportPdf(project, start, end).output("arraybuffer");
    self.postMessage({ bytes }, [bytes]);
  } catch {
    self.postMessage({ error: true });
  }
};
