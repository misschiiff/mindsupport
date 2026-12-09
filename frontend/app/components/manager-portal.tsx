"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./ui-icon";
import { createRequestKey, downloadLeadExport, requestBackend } from "../lib/api-client";

type LeadEmail = { id: string; category: string; subject: string; textBody: string; status: string; createdAt: string; sentAt: string | null; providerMessageId?: string | null; lastErrorCode: string | null };
type Lead = { id: string; name: string; email: string; phone: string; source: string; createdAt: string; archivedAt: string | null; contactConsent: boolean; emails: LeadEmail[]; availability?: string | null; preferredDay?: string | null; preferredFormat?: string | null; circumstances?: string[] };
type Booking = { id: string; leadId: string; service: string; date: string; status: string; archivedAt: string | null };
type Message = { id: string; text: string; createdAt: string; source: string; publishConsent: boolean; status: "NEW" | "REVIEWED" | "PUBLISHED" | "DECLINED"; reflectionText: string };
type Subscriber = { id: string; email: string; source: string; consentGiven: boolean; consentAt: string };
type Workspace = { leads: Lead[]; bookings: Booking[]; messages: Message[]; subscribers: Subscriber[] };
type Analytics = { periodDays: number; totals: { leads: number; newLeads: number; bookings: number; newBookings: number; anonymousMessages: number; publishedReflections: number; subscribers: number }; leadsBySource: { source: string; count: number }[]; bookingsByStatus: { status: string; count: number }[]; traffic: { connected: boolean } };
type Staff = { id: string; email: string; role: string };
type Section = "overview" | "messages" | "leads" | "reflections" | "subscribers" | "analytics";
type LeadSheet = { kind: "add-lead" | "edit-lead" | "add-booking" | "edit-booking" | "booking-details" | "follow-up"; leadId?: string; bookingId?: string };

const followUpPresets = {
  free_call: { subject: "Following up on your free call request", textBody: "Hello,\n\nThank you for reaching out to Mindsupport. I’m following up about your request for a free introductory call. Please reply with a convenient time to speak, or let us know if you have any questions.\n\nA time is only confirmed once we have agreed it together.\n\nWarmly,\nMindsupport Psychotherapy Ltd" },
  session_request: { subject: "Following up on your session request", textBody: "Hello,\n\nThank you for your session request to Mindsupport. I’m getting in touch to discuss availability and next steps. Please reply with a convenient time for us to contact you.\n\nYour session is not booked until we have agreed a time together.\n\nWarmly,\nMindsupport Psychotherapy Ltd" },
  availability: { subject: "A quick note about arranging a time with Mindsupport", textBody: "Hello,\n\nI’m following up to find a time that works for you. Please reply with a few days or times that suit you, and we’ll get back to you.\n\nWarmly,\nMindsupport Psychotherapy Ltd" },
  custom: { subject: "", textBody: "" },
} as const;

async function encodePdfAttachment(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return { filename: file.name, contentType: "application/pdf", contentBase64: btoa(binary) };
}

function ManagerSheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);
  return <dialog ref={dialog} className="manager-sheet" aria-labelledby="manager-sheet-title" onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === dialog.current) onClose(); }}>
    <header><h3 id="manager-sheet-title">{title}</h3><button type="button" className="manager-sheet-close" aria-label="Close panel" onClick={onClose}><Icon name="close" size={19}/></button></header>
    <div className="manager-sheet-body">{children}</div>
  </dialog>;
}

const emptyWorkspace: Workspace = { leads: [], bookings: [], messages: [], subscribers: [] };
const navigation: { id: Section; label: string; icon: string }[] = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "messages", label: "Anonymous messages", icon: "message" },
  { id: "leads", label: "Leads & bookings", icon: "calendar" },
  { id: "reflections", label: "Reflections", icon: "heart" },
  { id: "subscribers", label: "Quiet insights", icon: "mail" },
  { id: "analytics", label: "Analytics", icon: "chart" },
];
const analyticsEnabled = process.env.NEXT_PUBLIC_ENABLE_MANAGER_ANALYTICS === "true";

export function ManagerPortal() {
  const [staff, setStaff] = useState<Staff | null>(null);
  const [workspace, setWorkspace] = useState<Workspace>(emptyWorkspace);
  const [section, setSection] = useState<Section>("overview");
  const [phase, setPhase] = useState<"checking" | "signed-out" | "ready" | "unavailable">("checking");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [leadSheet, setLeadSheet] = useState<LeadSheet | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [reflectionCopies, setReflectionCopies] = useState<Record<string, string>>({});
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [analyticsError, setAnalyticsError] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const refreshWorkspace = useCallback(async () => {
    const data = await requestBackend<Workspace>("/api/admin/workspace");
    setWorkspace(data);
    setReflectionCopies((current) => {
      const next = { ...current };
      for (const message of data.messages) if (!(message.id in next)) next[message.id] = message.reflectionText || message.text;
      return next;
    });
  }, []);

  useEffect(() => {
    let active = true;
    requestBackend<{ staff: Staff }>("/api/auth/me").then(async (result) => {
      if (!active) return;
      setStaff(result.staff);
      try {
        await refreshWorkspace();
        if (active) setPhase("ready");
      } catch (reason) {
        if (active) {
          setError(reason instanceof Error ? reason.message : "The staff workspace could not be loaded.");
          setPhase("unavailable");
        }
      }
    }).catch((reason: unknown) => {
      if (!active) return;
      if (reason instanceof Error && reason.message.includes("backend service")) setPhase("unavailable");
      else if (reason instanceof Error && reason.message.includes("couldn’t reach")) setPhase("unavailable");
      else setPhase("signed-out");
    });
    return () => { active = false; };
  }, [refreshWorkspace]);

  const refreshAnalytics = useCallback(async () => {
    setAnalyticsError("");
    try { setAnalytics(await requestBackend<Analytics>("/api/admin/analytics")); }
    catch (reason) { setAnalyticsError(reason instanceof Error ? reason.message : "Analytics could not be loaded."); }
  }, []);

  useEffect(() => {
    if (analyticsEnabled && phase === "ready" && section === "analytics") void refreshAnalytics();
  }, [phase, section, refreshAnalytics]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    let authenticated = false;
    try {
      const result = await requestBackend<{ staff: Staff }>("/api/auth/login", {
        method: "POST",
        body: { email: String(form.get("email") ?? ""), password: String(form.get("password") ?? "") },
      });
      authenticated = true;
      setStaff(result.staff);
      await refreshWorkspace();
      setPhase("ready");
      setNotice("You’re signed in to the secure workspace.");
      formElement.reset();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to sign in right now.");
      if (authenticated) setPhase("unavailable");
    } finally { setBusy(false); }
  }

  async function signOut() {
    try { await requestBackend("/api/auth/logout", { method: "POST" }); }
    finally { setStaff(null); setWorkspace(emptyWorkspace); setPhase("signed-out"); setNotice(""); }
  }

  async function addLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true); setError("");
    try {
      await requestBackend("/api/admin/leads", {
        method: "POST", idempotencyKey: createRequestKey(),
        body: { name: String(form.get("name") ?? ""), email: String(form.get("email") ?? ""), phone: String(form.get("phone") ?? ""), source: String(form.get("source") ?? "Manual entry"), contactConsent: form.get("contactConsent") === "on" },
      });
      await refreshWorkspace(); setLeadSheet(null); formElement.reset(); setNotice("Lead added securely.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not add this lead."); }
    finally { setBusy(false); }
  }

  async function updateLead(event: FormEvent<HTMLFormElement>, lead: Lead) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setError("");
    try {
      await requestBackend(`/api/admin/leads/${encodeURIComponent(lead.id)}`, {
        method: "PATCH",
        body: { name: String(form.get("name") ?? ""), email: String(form.get("email") ?? ""), phone: String(form.get("phone") ?? ""), source: String(form.get("source") ?? "") },
      });
      await refreshWorkspace(); setLeadSheet(null); setNotice("Lead details updated.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update this lead."); }
    finally { setBusy(false); }
  }

  async function setArchived(kind: "leads" | "bookings", id: string, archived: boolean) {
    setBusy(true); setError("");
    try {
      await requestBackend(`/api/admin/${kind}/${encodeURIComponent(id)}/archive`, { method: "PATCH", body: { archived } });
      await refreshWorkspace();
      setNotice(`${kind === "leads" ? "Lead" : "Booking"} ${archived ? "archived" : "restored"}.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update this record."); }
    finally { setBusy(false); }
  }

  async function deleteMessage(message: Message) {
    if (!window.confirm("Permanently delete this anonymous message and its reflection? This cannot be undone.")) return;
    setBusy(true); setError("");
    try {
      await requestBackend(`/api/admin/messages/${encodeURIComponent(message.id)}`, { method: "DELETE" });
      await refreshWorkspace(); setNotice("Anonymous message permanently deleted.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not delete this message."); }
    finally { setBusy(false); }
  }

  async function deleteSubscriber(subscriber: Subscriber) {
    if (!window.confirm(`Permanently remove the sign-up for ${subscriber.email}?`)) return;
    setBusy(true); setError("");
    try {
      await requestBackend(`/api/admin/subscribers/${encodeURIComponent(subscriber.id)}`, { method: "DELETE" });
      await refreshWorkspace(); setNotice("Sign-up removed.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not remove this sign-up."); }
    finally { setBusy(false); }
  }

  async function addBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true); setError("");
    try {
      await requestBackend("/api/admin/bookings", {
        method: "POST", idempotencyKey: createRequestKey(),
        body: { leadId: String(form.get("leadId") ?? ""), tier: String(form.get("tier") ?? "") },
      });
      await refreshWorkspace(); setLeadSheet(null); formElement.reset(); setNotice("Session request created. Contact the client before confirming a time.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not create the booking."); }
    finally { setBusy(false); }
  }

  async function confirmBooking(event: FormEvent<HTMLFormElement>, booking: Booking) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const scheduledAt = String(form.get("scheduledAt") ?? "");
    setBusy(true); setError("");
    try {
      await requestBackend(`/api/admin/bookings/${encodeURIComponent(booking.id)}`, {
        method: "PATCH",
        body: { status: "CONFIRMED", scheduledAt: new Date(scheduledAt).toISOString(), contactedAndAgreed: form.get("contactedAndAgreed") === "on" },
      });
      await refreshWorkspace(); setLeadSheet(null); setNotice("Session time confirmed after client contact.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not confirm this session request."); }
    finally { setBusy(false); }
  }

  async function updateBooking(event: FormEvent<HTMLFormElement>, booking: Booking) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const status = String(form.get("status") ?? booking.status);
    const scheduledValue = String(form.get("scheduledAt") ?? "");
    const tier = String(form.get("tier") ?? "");
    setBusy(true); setError("");
    try {
      await requestBackend(`/api/admin/bookings/${encodeURIComponent(booking.id)}`, {
        method: "PATCH",
        body: {
          status,
          ...(tier ? { tier } : {}),
          ...(scheduledValue ? { scheduledAt: new Date(scheduledValue).toISOString() } : {}),
          contactedAndAgreed: form.get("contactedAndAgreed") === "on",
        },
      });
      await refreshWorkspace(); setLeadSheet(null); setNotice("Booking details updated.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update this booking."); }
    finally { setBusy(false); }
  }

  async function cancelBooking(booking: Booking) {
    setBusy(true); setError("");
    try {
      await requestBackend(`/api/admin/bookings/${encodeURIComponent(booking.id)}`, {
        method: "PATCH", body: { status: "CANCELLED", contactedAndAgreed: false },
      });
      await refreshWorkspace(); setLeadSheet(null); setNotice("Session request cancelled.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not cancel this session request."); }
    finally { setBusy(false); }
  }

  async function sendFollowUp(event: FormEvent<HTMLFormElement>, lead: Lead) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const templateKey = String(form.get("templateKey") ?? "custom");
    setBusy(true); setError("");
    try {
      const file = form.get("attachment");
      let attachment: Awaited<ReturnType<typeof encodePdfAttachment>> | null = null;
      if (file instanceof File && file.size > 0) {
        if (!file.name.toLowerCase().endsWith(".pdf") || file.size > 5 * 1024 * 1024) throw new Error("Choose a PDF file no larger than 5 MB.");
        const header = new Uint8Array(await file.slice(0, 5).arrayBuffer());
        if (String.fromCharCode(...header) !== "%PDF-") throw new Error("That file does not appear to be a valid PDF.");
        attachment = await encodePdfAttachment(file);
      }
      await requestBackend(`/api/admin/leads/${encodeURIComponent(lead.id)}/follow-up?templateKey=${encodeURIComponent(templateKey)}`, {
        method: "POST", idempotencyKey: createRequestKey(),
        body: {
          subject: String(form.get("subject") ?? ""),
          textBody: String(form.get("textBody") ?? ""),
          ...(attachment ? { attachments: [attachment] } : {}),
        },
      });
      await refreshWorkspace(); setLeadSheet(null); formElement.reset(); setNotice("Follow-up email queued. Delivery status will appear on this lead.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not queue the follow-up email."); }
    finally { setBusy(false); }
  }

  async function exportLeads() {
    setIsExporting(true); setError("");
    try { await downloadLeadExport(); setNotice("Lead spreadsheet downloaded. Open the CSV in Google Sheets."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not download lead records."); }
    finally { setIsExporting(false); }
  }

  async function reviewMessage(message: Message, status: "REVIEWED" | "PUBLISHED" | "DECLINED") {
    setBusy(true); setError("");
    try {
      await requestBackend(`/api/admin/messages/${encodeURIComponent(message.id)}`, {
        method: "PATCH",
        body: { status, reflectionText: reflectionCopies[message.id] || "" },
      });
      await refreshWorkspace();
      setNotice(status === "PUBLISHED"
        ? "Reflection is public on the Reflections wall."
        : status === "REVIEWED" && message.status === "PUBLISHED"
          ? "Reflection is now private and hidden from the Reflections wall."
          : `Message marked ${status.toLowerCase()}.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update the message."); }
    finally { setBusy(false); }
  }

  if (phase === "checking") return <main className="manager-page"><div className="manager-login-shell"><section className="manager-panel"><p>Checking staff session…</p></section></div></main>;

  if (phase !== "ready") return <main className="manager-page"><header className="manager-top"><div><span className="section-label">MINDSUPPORT · STAFF ACCESS</span><h1>Practice <em>workspace.</em></h1></div><span className="demo-mode"><i/> SECURE SIGN-IN</span></header><div className="manager-login-shell"><section className="manager-panel manager-login-panel"><span className="manager-avatar"><Icon name="shield" size={19}/></span><h2>{phase === "unavailable" ? "Workspace unavailable" : "Sign in to continue"}</h2><p>{phase === "unavailable" ? "The API or database is not ready yet. Check the backend connection and migration status, then reload this page." : "Only authorized Mindsupport staff can view leads, bookings, messages, and subscriber records."}</p>{phase === "unavailable" && error && <p className="form-error" role="alert">{error}</p>}{phase === "signed-out" && <form className="manager-login-form" onSubmit={signIn}><label>Email address<input name="email" type="email" autoComplete="username" required maxLength={254}/></label><label>Password<input name="password" type="password" autoComplete="current-password" required maxLength={128}/></label>{error && <p className="form-error" role="alert">{error}</p>}<button type="submit" className="manager-action manager-action-primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button></form>}<small>Staff accounts are created privately by an administrator. There is no public sign-up.</small></section></div></main>;

  const newMessages = workspace.messages.filter((message) => message.status === "NEW").length;
  const openLeadCount = workspace.leads.filter((lead) => !lead.archivedAt).length;
  const pendingBookingCount = workspace.bookings.filter((booking) => !booking.archivedAt && (booking.status === "REQUESTED" || booking.status === "NEEDS_SCHEDULING")).length;
  const published = workspace.messages.filter((message) => message.status === "PUBLISHED");
  const privateReflections = workspace.messages.filter((message) => message.status === "REVIEWED" && message.publishConsent && Boolean(message.reflectionText?.trim()));
  const currentLabel = navigation.find((item) => item.id === section && (analyticsEnabled || item.id !== "analytics"))?.label || "Workspace";
  const visibleNavigation = analyticsEnabled ? navigation : navigation.filter((item) => item.id !== "analytics");
  const activeLead = leadSheet?.leadId ? workspace.leads.find((lead) => lead.id === leadSheet.leadId) : undefined;
  const activeBooking = leadSheet?.bookingId ? workspace.bookings.find((booking) => booking.id === leadSheet.bookingId) : undefined;
  const activeBookingLead = activeBooking ? workspace.leads.find((lead) => lead.id === activeBooking.leadId) : activeLead;

  return <main className="manager-page">
    <header className="manager-top"><div><span className="section-label">SECURE PRACTICE WORKSPACE</span><h1>Good morning, <em>team.</em></h1></div><div className="manager-user"><span>{staff?.email} · {staff?.role}</span><button type="button" className="manager-action manager-action-secondary" onClick={() => void signOut()}>Sign out</button></div></header>
    <div className="manager-workspace">
      <aside className="manager-sidebar"><div className="manager-sidebar-title"><span className="manager-avatar"><Icon name="grid" size={17}/></span><span><b>Mindsupport</b><small>Authenticated staff</small></span></div><nav aria-label="Manager sections">{visibleNavigation.map((item) => <button type="button" key={item.id} className={section === item.id ? "active" : ""} onClick={() => { setSection(item.id); setNotice(""); setError(""); }}><Icon name={item.icon} size={17}/>{item.label}{item.id === "messages" && newMessages > 0 && <span className="manager-nav-count">{newMessages}</span>}</button>)}</nav><div className="manager-sidebar-note"><Icon name="shield" size={16}/><span>Secure session<br/>Staff access</span></div></aside>
      <div className="manager-main"><header className="manager-main-head"><div><span className="section-label">PRACTICE WORKSPACE</span><h2>{currentLabel}</h2></div><span className="demo-mode"><i/> LIVE DATABASE</span></header>
        {notice && <p className="manager-notice" role="status">{notice}</p>}{error && <p className="form-error" role="alert">{error}</p>}

        {section === "overview" && <><div className="manager-stats"><article><span>Active leads</span><b>{openLeadCount}</b><small>Website and manually added</small></article><article><span>Open session requests</span><b>{pendingBookingCount}</b><small>Need staff follow-up</small></article><article><span>Messages to review</span><b>{newMessages}</b><small>Consent recorded per message</small></article><article><span>Quiet insights opt-ins</span><b>{workspace.subscribers.length}</b><small>Kept separate from messages</small></article></div><section className="manager-panel"><div className="manager-panel-head"><div><h3>Next actions</h3><p>Review messages, follow up with leads, and contact people before confirming a time.</p></div></div><div className="manager-workflow"><span>1 <b>Review anonymous messages</b></span><span>2 <b>Follow up with leads</b></span><span>3 <b>Agree a session time</b></span><span>4 <b>Confirm after contacting the client</b></span></div></section></>}

        {section === "leads" && <>
          <section className="manager-panel">
            <div className="manager-panel-head"><div><h3>Leads and session requests</h3><p>Open a lead’s actions to edit details, create a request or follow up by email.</p></div><div className="manager-row-actions"><button type="button" className="manager-action manager-action-secondary" onClick={() => setShowArchived((value) => !value)}>{showArchived ? "Show active records" : "Show archived records"}</button><button type="button" className="manager-action manager-action-secondary" disabled={isExporting || workspace.leads.filter((lead) => !lead.archivedAt).length === 0} onClick={() => void exportLeads()}><Icon name="download" size={15}/>{isExporting ? "Preparing…" : "Download lead spreadsheet"}</button><button type="button" className="manager-action" onClick={() => setLeadSheet({ kind: "add-lead" })}><Icon name="plus" size={15}/>Add lead</button></div></div>
            <p className="manager-footnote">The CSV includes contact details, consent, availability, session requests, agreed times, and email delivery status. Open it in Google Sheets. Anonymous messages and subscriber records are not included.</p>
            {workspace.leads.filter((lead) => showArchived || !lead.archivedAt).map((lead) => <article className="manager-lead-card" key={lead.id}>
              <div className="manager-lead-heading"><span className="manager-avatar">{lead.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span><span><b>{lead.name}</b><small>{lead.email}{lead.phone ? " · " + lead.phone : ""}</small></span><div className="manager-lead-actions">{!lead.archivedAt && <><button type="button" className="manager-icon-action" aria-label={`Create session request for ${lead.name}`} title="Create session request" onClick={() => setLeadSheet({ kind: "add-booking", leadId: lead.id })}><Icon name="calendar" size={17}/></button><button type="button" className="manager-icon-action" aria-label={`Email ${lead.name}`} title={lead.contactConsent ? "Email follow-up" : "Contact permission not recorded"} disabled={!lead.contactConsent} onClick={() => setLeadSheet({ kind: "follow-up", leadId: lead.id })}><Icon name="mail" size={17}/></button></>}<button type="button" className="manager-icon-action" aria-label={`Edit ${lead.name}`} title="Edit lead details" onClick={() => setLeadSheet({ kind: "edit-lead", leadId: lead.id })}><Icon name="edit" size={16}/></button><button type="button" className="manager-action manager-action-secondary manager-archive-action" disabled={busy} onClick={() => void setArchived("leads", lead.id, !lead.archivedAt)}>{lead.archivedAt ? "Restore" : "Archive"}</button></div></div>
              {workspace.bookings.filter((booking) => booking.leadId === lead.id && (showArchived ? Boolean(booking.archivedAt) || Boolean(lead.archivedAt) : !booking.archivedAt)).map((booking) => <div className="manager-booking-row" key={booking.id}><span><b>{booking.service}</b><small className={"row-status " + (booking.status === "CONFIRMED" ? "new" : "pending")}>{booking.status === "CONFIRMED" ? "Confirmed" : booking.status === "CANCELLED" ? "Cancelled" : "Needs follow-up"}</small></span><div className="manager-booking-actions"><button type="button" className="manager-icon-action" aria-label={`View agreed date and time for ${booking.service}`} title={booking.date ? `Agreed time: ${new Date(booking.date).toLocaleString()}` : "Date and time to be agreed"} onClick={() => setLeadSheet({ kind: "booking-details", bookingId: booking.id })}><Icon name="clock" size={17}/></button><button type="button" className="manager-icon-action" aria-label={`Edit ${booking.service}`} title="Edit session request" onClick={() => setLeadSheet({ kind: "edit-booking", bookingId: booking.id })}><Icon name="edit" size={16}/></button><button type="button" className="manager-action manager-action-secondary manager-archive-action" disabled={busy} onClick={() => void setArchived("bookings", booking.id, !booking.archivedAt)}>{booking.archivedAt ? "Restore" : "Archive"}</button></div></div>)}
            </article>)}
            {workspace.leads.filter((lead) => showArchived || !lead.archivedAt).length === 0 && <p className="manager-empty">{showArchived ? "No archived leads or bookings." : "No active leads have been received yet."}</p>}
          </section>
          {leadSheet && <ManagerSheet title={leadSheet.kind === "add-lead" ? "Add lead" : leadSheet.kind === "edit-lead" ? "Edit lead details" : leadSheet.kind === "add-booking" ? "Create session request" : leadSheet.kind === "follow-up" ? "Email follow-up" : leadSheet.kind === "edit-booking" ? "Edit session request" : "Session request details"} onClose={() => setLeadSheet(null)}>
            {leadSheet.kind === "add-lead" && <form className="manager-form manager-sheet-form" onSubmit={(event) => void addLead(event)}><label>Name<input name="name" required maxLength={100}/></label><label>Email<input name="email" type="email" required maxLength={254}/></label><label>Phone <span>Optional</span><input name="phone" type="tel" maxLength={40}/></label><label>Source<select name="source"><option>Manual entry</option><option>Referral</option><option>Social media</option><option>Other</option></select></label><label className="consent"><input name="contactConsent" type="checkbox" required/><span>I have permission to contact this person by email.</span></label><button className="manager-action manager-action-primary" disabled={busy} type="submit">{busy ? "Saving…" : "Save lead"}</button></form>}
            {activeLead && leadSheet.kind === "edit-lead" && <><div className="manager-sheet-person"><b>{activeLead.name}</b><span>{activeLead.email}</span><span>{activeLead.phone || "No phone number recorded"}</span></div><form className="manager-form manager-sheet-form" onSubmit={(event) => void updateLead(event, activeLead)}><label>Name<input name="name" required maxLength={100} defaultValue={activeLead.name}/></label><label>Email<input name="email" type="email" required maxLength={254} defaultValue={activeLead.email}/></label><label>Phone <span>Optional</span><input name="phone" type="tel" maxLength={40} defaultValue={activeLead.phone}/></label><label>Source<input name="source" required maxLength={80} defaultValue={activeLead.source}/></label><p className="manager-footnote">Contact permission is {activeLead.contactConsent ? "recorded" : "not recorded"}. Changing the email clears existing permission until it is confirmed again.</p><button className="manager-action manager-action-primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save lead changes"}</button></form>{activeLead.availability && <dl className="manager-detail-list"><div><dt>Preferred format</dt><dd>{activeLead.preferredFormat || "Not provided"}</dd></div><div><dt>Availability</dt><dd>{activeLead.availability}{activeLead.preferredDay ? ` · ${activeLead.preferredDay}` : ""}</dd></div>{activeLead.circumstances?.length ? <div><dt>Shared context</dt><dd>{activeLead.circumstances.join(", ")}</dd></div> : null}</dl>}</>}
            {activeLead && leadSheet.kind === "add-booking" && <><div className="manager-sheet-person"><b>{activeLead.name}</b><span>{activeLead.email}</span><span>{activeLead.phone || "No phone number recorded"}</span></div><form className="manager-form manager-sheet-form" onSubmit={(event) => void addBooking(event)}><input type="hidden" name="leadId" value={activeLead.id}/><label>Session type<select name="tier" required defaultValue=""><option value="" disabled>Choose a session type</option><option value="15-minute">15-minute introductory call</option><option value="50-minute">50-minute session</option><option value="2-hour">2-hour session</option><option value="5-hour">5-hour session</option></select></label><p className="manager-footnote">Contact the client and agree the details before confirming a time. No payment is collected here.</p><button className="manager-action manager-action-primary" disabled={busy} type="submit">{busy ? "Saving…" : "Create session request"}</button></form></>}
            {activeLead && leadSheet.kind === "follow-up" && <><div className="manager-sheet-person"><b>To: {activeLead.name}</b><span>{activeLead.email}</span></div><form className="manager-form manager-sheet-form" onSubmit={(event) => void sendFollowUp(event, activeLead)}><label>Message type<select name="templateKey" defaultValue={activeLead.source.toLowerCase().includes("session") ? "session_request" : "free_call"} onChange={(event) => { const preset = followUpPresets[event.currentTarget.value as keyof typeof followUpPresets]; const form = event.currentTarget.form; if (form) { (form.elements.namedItem("subject") as HTMLInputElement).value = preset.subject; (form.elements.namedItem("textBody") as HTMLTextAreaElement).value = preset.textBody; } }}><option value="free_call">Free introductory call</option><option value="session_request">Session request</option><option value="availability">Discuss availability</option><option value="custom">Write a custom email</option></select></label><label>Email subject<input name="subject" required maxLength={160} defaultValue={activeLead.source.toLowerCase().includes("session") ? followUpPresets.session_request.subject : followUpPresets.free_call.subject}/></label><label>Your message<textarea name="textBody" required maxLength={4000} rows={7} defaultValue={activeLead.source.toLowerCase().includes("session") ? followUpPresets.session_request.textBody : followUpPresets.free_call.textBody} placeholder="Write a brief follow-up. Avoid including sensitive personal or clinical details."/></label><label>Attach a PDF (optional)<input name="attachment" type="file" accept=".pdf,application/pdf"/><small>One PDF file, up to 5 MB.</small></label><p className="manager-footnote">Queued through Resend. Attach only PDFs you are authorized to share. File contents are removed after delivery or final failure.</p><button className="manager-action manager-action-primary" type="submit" disabled={busy}>{busy ? "Queueing…" : "Send follow-up email"}</button></form>{activeLead.emails.length > 0 && <div className="manager-email-history"><b>Email activity</b>{activeLead.emails.map((email) => <small key={email.id}>{email.subject} · {email.status.toLowerCase().replaceAll("_", " ")}{email.lastErrorCode ? ` · ${email.lastErrorCode}` : ""}{email.providerMessageId ? ` · Resend ID ${email.providerMessageId}` : ""}{email.sentAt ? " · accepted " + new Date(email.sentAt).toLocaleString() : ""}</small>)}</div>}</>}
            {activeBooking && leadSheet.kind === "booking-details" && <><div className="manager-sheet-person"><b>{activeBookingLead?.name || "Lead"}</b><span>{activeBookingLead?.email || ""}</span></div><dl className="manager-detail-list"><div><dt>Session request</dt><dd>{activeBooking.service}</dd></div><div><dt>Status</dt><dd>{activeBooking.status === "CONFIRMED" ? "Confirmed" : activeBooking.status === "CANCELLED" ? "Cancelled" : "Needs follow-up"}</dd></div><div><dt>Agreed date and time</dt><dd>{activeBooking.date ? new Date(activeBooking.date).toLocaleString() : "Not agreed yet"}</dd></div><div><dt>Contact phone</dt><dd>{activeBookingLead?.phone || "Not provided"}</dd></div></dl><div className="manager-sheet-actions"><button type="button" className="manager-action manager-action-secondary" onClick={() => setLeadSheet({ kind: "edit-booking", bookingId: activeBooking.id })}><Icon name="edit" size={15}/>Edit details</button>{activeBooking.status !== "CONFIRMED" && activeBooking.status !== "CANCELLED" && !activeBooking.archivedAt && <form className="manager-form manager-sheet-form" onSubmit={(event) => void confirmBooking(event, activeBooking)}><label>Agreed date and time<input name="scheduledAt" type="datetime-local" required/></label><label className="consent"><input name="contactedAndAgreed" type="checkbox" required/><span>I contacted the client and agreed this time with them.</span></label><button type="submit" className="manager-action manager-action-primary" disabled={busy}>Confirm session time</button><button type="button" className="manager-text-action manager-danger-action" disabled={busy} onClick={() => void cancelBooking(activeBooking)}>Cancel request</button></form>}</div></>}
            {activeBooking && leadSheet.kind === "edit-booking" && <><div className="manager-sheet-person"><b>{activeBookingLead?.name || "Lead"}</b><span>{activeBookingLead?.email || ""}</span></div><form className="manager-form manager-sheet-form" onSubmit={(event) => void updateBooking(event, activeBooking)}><label>Session type<select name="tier" defaultValue={activeBooking.service.includes("50-minute") ? "50-minute" : activeBooking.service.includes("2-hour") ? "2-hour" : activeBooking.service.includes("5-hour") ? "5-hour" : "15-minute"}><option value="15-minute">15-minute introductory call</option><option value="50-minute">50-minute session</option><option value="2-hour">2-hour session</option><option value="5-hour">5-hour session</option></select></label><label>Status<select name="status" defaultValue={activeBooking.status}><option value="REQUESTED">Requested</option><option value="NEEDS_SCHEDULING">Needs scheduling</option><option value="CONFIRMED">Confirmed</option><option value="CANCELLED">Cancelled</option></select></label><label>Agreed date and time<input name="scheduledAt" type="datetime-local" defaultValue={activeBooking.date ? new Date(new Date(activeBooking.date).getTime() - new Date(activeBooking.date).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ""}/></label><label className="consent"><input name="contactedAndAgreed" type="checkbox"/><span>Required when confirming: I contacted the client and agreed this time.</span></label><button className="manager-action manager-action-primary" disabled={busy} type="submit">Save session request</button></form></>}
          </ManagerSheet>}
        </>}

        {section === "messages" && <section className="manager-panel"><div className="manager-panel-head"><div><h3>Anonymous message review</h3><p>Messages contain no contact details or IP address. A reviewed version appears publicly only after you publish it.</p></div><span className="row-status pending">{newMessages} new</span></div>{workspace.messages.length === 0 ? <p className="manager-empty">No anonymous messages to review.</p> : workspace.messages.map((message) => <article className="manager-lead-card" key={message.id}><div className="manager-message-card"><div className="manager-message-meta"><b>Anonymous message</b><span>{new Date(message.createdAt).toLocaleString()}</span><span className={`row-status ${message.status === "PUBLISHED" ? "new" : "pending"}`}>{message.status}</span></div><p>{message.text}</p><small>Publication consent: {message.publishConsent ? "Yes" : "No"}</small>{message.status !== "DECLINED" ? <><label className="field-label" htmlFor={`reflection-copy-${message.id}`}>Public reflection text draft</label><textarea id={`reflection-copy-${message.id}`} className="manager-reflection-edit" value={reflectionCopies[message.id] || ""} maxLength={2000} onChange={(event) => setReflectionCopies((current) => ({ ...current, [message.id]: event.target.value }))}/><div className="manager-row-actions"><button type="button" className="manager-action manager-action-secondary" disabled={busy} onClick={() => void reviewMessage(message, "REVIEWED")}>Save private draft</button><button type="button" className="manager-action manager-action-primary" disabled={busy || !message.publishConsent} onClick={() => void reviewMessage(message, "PUBLISHED")}>{message.status === "PUBLISHED" ? "Save & keep public" : "Review & publish"}</button><button type="button" className="manager-text-action" disabled={busy} onClick={() => void reviewMessage(message, "DECLINED")}>Decline</button></div></> : <button type="button" className="manager-action manager-action-secondary" disabled={busy} onClick={() => void reviewMessage(message, "REVIEWED")}>Restore to review</button>}<button type="button" className="manager-text-action manager-danger-action" disabled={busy} onClick={() => void deleteMessage(message)}>Delete message</button></div></article>)}</section>}

        {section === "reflections" && <section className="manager-panel"><div className="manager-panel-head"><div><h3>Reflections visibility</h3><p>Choose whether each reviewed reflection is public on the visitor wall or private in the manager.</p></div><span>{published.length} public · {privateReflections.length} private</span></div>{published.length || privateReflections.length ? <>{published.map((message) => <article className="manager-reflection-row" key={message.id}><p>“{message.reflectionText}”</p><small>Anonymous · {new Date(message.createdAt).toLocaleDateString()} · Public</small><button type="button" className="manager-text-action" disabled={busy} onClick={() => void reviewMessage(message, "REVIEWED")}>Make private</button></article>)}{privateReflections.map((message) => <article className="manager-reflection-row" key={message.id}><p>“{message.reflectionText}”</p><small>Anonymous · {new Date(message.createdAt).toLocaleDateString()} · Private</small><button type="button" className="manager-text-action" disabled={busy || !message.publishConsent} onClick={() => void reviewMessage(message, "PUBLISHED")}>Make public</button></article>)}</> : <p className="manager-empty">No reviewed reflections yet. Review an anonymous message before setting its visibility.</p>}<p className="manager-footnote">Private reflections are excluded from the public feed. Subscriber records remain separate from anonymous messages.</p></section>}

        {section === "subscribers" && <section className="manager-panel"><div className="manager-panel-head"><div><h3>Quiet insights sign-ups</h3><p>Stored separately from anonymous messages. Welcome email and unsubscribe delivery are not connected yet.</p></div><span>{workspace.subscribers.length} subscribers</span></div>{workspace.subscribers.map((subscriber) => <article className="manager-subscriber-row" key={subscriber.id}><b>{subscriber.email}</b><small>Source: {subscriber.source} · Consent: {new Date(subscriber.consentAt).toLocaleString()}</small><button type="button" className="manager-text-action manager-danger-action" disabled={busy} onClick={() => void deleteSubscriber(subscriber)}>Remove sign-up</button></article>)}{workspace.subscribers.length === 0 && <p className="manager-empty">No opt-ins yet.</p>}</section>}
        {section === "analytics" && analyticsEnabled && <>{analyticsError && <div className="analytics-error" role="alert"><div><b>Analytics could not load</b><span>{analyticsError}</span><small>If the API reports “Route not found,” deploy the backend version that includes the admin analytics route, then retry.</small></div><button type="button" className="manager-action manager-action-secondary" onClick={() => void refreshAnalytics()}>Retry</button></div>}{!analytics && !analyticsError && <p className="manager-footnote" role="status">Loading enquiry and booking totals…</p>}<div className="manager-stats analytics-stats"><article><span>Total leads</span><b>{analytics?.totals.leads ?? "—"}</b><small>{analytics?.totals.newLeads ?? "—"} in the last 30 days</small></article><article><span>Session requests</span><b>{analytics?.totals.bookings ?? "—"}</b><small>{analytics?.totals.newBookings ?? "—"} in the last 30 days</small></article><article><span>Anonymous messages</span><b>{analytics?.totals.anonymousMessages ?? "—"}</b><small>{analytics?.totals.publishedReflections ?? "—"} published</small></article><article><span>Quiet insights opt-ins</span><b>{analytics?.totals.subscribers ?? "—"}</b><small>Active subscribers</small></article></div><section className="manager-panel"><div className="manager-panel-head"><div><h3>Lead sources</h3><p>Aggregate counts only; no message text or subscriber identity is shown.</p></div><span className="demo-mode"><i/> LIVE DATABASE</span></div>{analytics?.leadsBySource.length ? <div className="manager-source-list">{analytics.leadsBySource.map((item) => <div key={item.source}><span>{item.source}</span><b>{item.count}</b></div>)}</div> : analytics ? <p className="manager-empty">No lead activity to report yet.</p> : null}</section><section className="manager-panel"><div className="manager-panel-head"><div><h3>Website traffic and audience</h3><p>Visitor counts, popular pages, referral traffic, device trends, and aggregate age ranges come from a separate analytics provider.</p></div><span className="row-status pending">Not connected</span></div><p className="manager-footnote">This dashboard now reports enquiries and bookings from the live database. Traffic and demographic analytics still need a Google Analytics 4 property and reporting credentials; connect those without sending form contents, email addresses, or individual records to analytics.</p></section></>}
      </div>
    </div>
  </main>;
}
