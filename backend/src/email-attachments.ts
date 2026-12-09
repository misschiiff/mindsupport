export const MAX_PDF_ATTACHMENT_BYTES = 5 * 1024 * 1024;

export type PdfEmailAttachment = {
  filename: string;
  contentType: "application/pdf";
  contentBase64: string;
};

export function validatePdfAttachment(attachment: PdfEmailAttachment): PdfEmailAttachment | null {
  const bytes = Buffer.from(attachment.contentBase64, "base64");
  if (
    bytes.length > MAX_PDF_ATTACHMENT_BYTES ||
    bytes.toString("base64") !== attachment.contentBase64 ||
    bytes.subarray(0, 5).toString("ascii") !== "%PDF-"
  ) return null;

  const basename = attachment.filename.split(/[\\/]/).at(-1) || "attachment.pdf";
  const safeFilename = basename.replace(/[^A-Za-z0-9._ -]/g, "_").replace(/^[. ]+/, "").slice(0, 175);
  return {
    filename: safeFilename.toLowerCase().endsWith(".pdf") ? safeFilename : `${safeFilename || "attachment"}.pdf`,
    contentType: "application/pdf",
    contentBase64: attachment.contentBase64,
  };
}
