export async function parsePdf(buffer: Buffer): Promise<string> {
  try {
    const { createRequire } = await import("module");
    const req = createRequire(import.meta.url);
    const pdfParse = req("pdf-parse/lib/pdf-parse.js");
    const data = await pdfParse(buffer);
    return (data.text || "").trim();
  } catch (err) {
    throw new Error("PDF parsing failed: " + String(err));
  }
}
