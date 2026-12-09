import assert from "node:assert/strict";
import test from "node:test";
import { brandedEmailHtml, followUpTemplate, requestConfirmationTemplate } from "../src/email-templates.js";
import { MAX_PDF_ATTACHMENT_BYTES, validatePdfAttachment } from "../src/email-attachments.js";

test("request confirmations are specific to each inquiry and do not promise a booking", () => {
  const call = requestConfirmationTemplate("free_call");
  const session = requestConfirmationTemplate("session_request");

  assert.notEqual(call.category, session.category);
  assert.notEqual(call.subject, session.subject);
  assert.match(call.textBody, /free introductory call/);
  assert.match(session.textBody, /session request/);
  assert.match(call.textBody, /not booked until we agree a time/);
  assert.match(session.textBody, /not booked until we agree a time/);
});

test("follow-up presets cover inquiry types and reserve blank content for custom emails", () => {
  assert.match(followUpTemplate("free_call")!.subject, /free call/);
  assert.match(followUpTemplate("session_request")!.subject, /session request/);
  assert.match(followUpTemplate("availability")!.textBody, /time that works/);
  assert.equal(followUpTemplate("custom"), null);
});

test("branded HTML uses the configured logo and escapes message content", () => {
  const originalOrigin = process.env.FRONTEND_ORIGIN;
  process.env.FRONTEND_ORIGIN = "https://www.example.test/";
  try {
    const html = brandedEmailHtml("Hello <script>alert('x')</script>\n\nThanks & goodbye.");
    assert.match(html, /https:\/\/www\.example\.test\/mindsupport-logo\.png/);
    assert.match(html, /Mindsupport Psychotherapy Ltd/);
    assert.doesNotMatch(html, /<script>/);
    assert.match(html, /&lt;script&gt;/);
    assert.match(html, /Thanks &amp; goodbye\./);
  } finally {
    if (originalOrigin === undefined) delete process.env.FRONTEND_ORIGIN;
    else process.env.FRONTEND_ORIGIN = originalOrigin;
  }
});

test("PDF attachments must contain a PDF header, stay within 5 MB, and use a safe filename", () => {
  const valid = Buffer.from("%PDF-1.7\nexample").toString("base64");
  const accepted = validatePdfAttachment({ filename: "../health-plan.pdf", contentType: "application/pdf", contentBase64: valid });
  assert.equal(accepted?.filename, "health-plan.pdf");
  assert.equal(validatePdfAttachment({ filename: "not-a-pdf.pdf", contentType: "application/pdf", contentBase64: Buffer.from("plain text").toString("base64") }), null);
  assert.equal(MAX_PDF_ATTACHMENT_BYTES, 5 * 1024 * 1024);
});
