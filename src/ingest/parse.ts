// ─────────────────────────────────────────────
// PDF parser
// Extracts plain text from a PDF buffer.
// Returns the full text as a string.
// ─────────────────────────────────────────────

import pdfParse from 'pdf-parse'

export async function extractTextFromPDF(buffer: Buffer): Promise<string> {
  const data = await pdfParse(buffer)

  // pdf-parse puts a lot of whitespace between pages — normalise it
  const text = data.text
    .replace(/\r\n/g, '\n')        // normalise line endings
    .replace(/\n{3,}/g, '\n\n')    // collapse 3+ blank lines into 2
    .trim()

  if (!text) throw new Error('PDF contains no extractable text (may be scanned image)')

  return text
}