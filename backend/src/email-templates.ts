export type FollowUpTemplateKey = "free_call" | "session_request" | "availability" | "custom";

export function requestConfirmationTemplate(kind: "free_call" | "session_request") {
  if (kind === "free_call") return {
    category: "free_call_confirmation",
    subject: "We’ve received your request for a free call",
    textBody: "Thank you for reaching out to Mindsupport. We’ve received your request for a free introductory call. A member of our team will contact you using the details you provided to discuss a suitable time. The call is not booked until we agree a time together.\n\nIf you did not submit this request, you can ignore this email.\n\nMindsupport Psychotherapy Ltd",
  };
  return {
    category: "session_request_confirmation",
    subject: "We’ve received your session request",
    textBody: "Thank you for contacting Mindsupport. We’ve received your session request. A member of our team will contact you using the details you provided to discuss availability and next steps. Your session is not booked until we agree a time together.\n\nIf you did not submit this request, you can ignore this email.\n\nMindsupport Psychotherapy Ltd",
  };
}

export function followUpTemplate(key: FollowUpTemplateKey): { subject: string; textBody: string } | null {
  const templates: Record<Exclude<FollowUpTemplateKey, "custom">, { subject: string; textBody: string }> = {
    free_call: {
      subject: "Following up on your free call request",
      textBody: "Hello,\n\nThank you for reaching out to Mindsupport. I’m following up about your request for a free introductory call. Please reply with a convenient time to speak, or let us know if you have any questions.\n\nA time is only confirmed once we have agreed it together.\n\nWarmly,\nMindsupport Psychotherapy Ltd",
    },
    session_request: {
      subject: "Following up on your session request",
      textBody: "Hello,\n\nThank you for your session request to Mindsupport. I’m getting in touch to discuss availability and the next steps. Please reply with a convenient time for us to contact you.\n\nYour session is not booked until we have agreed a time together.\n\nWarmly,\nMindsupport Psychotherapy Ltd",
    },
    availability: {
      subject: "A quick note about arranging a time with Mindsupport",
      textBody: "Hello,\n\nI’m following up to find a time that works for you. Please reply with a few days or times that suit you, and we’ll get back to you.\n\nWarmly,\nMindsupport Psychotherapy Ltd",
    },
  };
  return key === "custom" ? null : templates[key];
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
}

export function brandedEmailHtml(text: string) {
  const frontendOrigin = process.env.FRONTEND_ORIGIN || "https://mindsupporthq.com";
  const logoUrl = `${frontendOrigin.replace(/\/$/, "")}/mindsupport-logo.png`;
  const body = text.split(/\n{2,}/).map((paragraph) => `<p style="margin:0 0 18px;line-height:1.65;color:#34443a">${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`).join("");
  return `<!doctype html><html lang="en"><body style="margin:0;background:#f5f4eb;font-family:Arial,Helvetica,sans-serif;color:#18351c"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f4eb;padding:32px 12px"><tr><td align="center"><table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;background:#fffefa;border:1px solid #e7e5d8;border-radius:18px;overflow:hidden"><tr><td style="padding:24px 32px;border-bottom:1px solid #e7e5d8"><img src="${escapeHtml(logoUrl)}" width="148" alt="Mindsupport" style="display:block;width:148px;max-width:100%;height:auto"></td></tr><tr><td style="padding:32px">${body}</td></tr><tr><td style="padding:20px 32px;background:#f8f7f0;border-top:1px solid #e7e5d8;color:#647265;font-size:12px;line-height:1.6">Mindsupport Psychotherapy Ltd<br><a href="${escapeHtml(frontendOrigin)}" style="color:#176b22">mindsupporthq.com</a><br><span>This email relates to a request you sent to Mindsupport.</span></td></tr></table></td></tr></table></body></html>`;
}
