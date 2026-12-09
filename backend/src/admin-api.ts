import { Router, type Request, type Response, type NextFunction } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "./db.js";
import { idempotentMutation } from "./public-api.js";
import { requireRole, requireStaff, type AuthConfig } from "./auth.js";
import { followUpTemplate, type FollowUpTemplateKey } from "./email-templates.js";
import { validatePdfAttachment } from "./email-attachments.js";

const manualLeadSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: z.string().trim().max(40).optional().default(""),
  source: z.string().trim().min(1).max(80).default("Manual entry"),
  contactConsent: z.literal(true),
}).strict();

const leadUpdateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: z.string().trim().max(40).optional().default(""),
  source: z.string().trim().min(1).max(80),
}).strict();

const followUpEmailSchema = z.object({
  templateKey: z.enum(["free_call", "session_request", "availability", "custom"]),
  subject: z.string().trim().max(160).optional().default(""),
  textBody: z.string().trim().max(4000).optional().default(""),
  attachments: z.array(z.object({
    filename: z.string().trim().min(1).max(180),
    contentType: z.literal("application/pdf"),
    contentBase64: z.string().min(8).max(7_000_000).regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/),
  }).strict()).max(1).optional().default([]),
}).strict().superRefine((value, context) => {
  const preset = followUpTemplate(value.templateKey);
  if (!(value.subject || preset?.subject)) context.addIssue({ code: "custom", message: "Enter an email subject.", path: ["subject"] });
  if (!(value.textBody || preset?.textBody)) context.addIssue({ code: "custom", message: "Write an email message.", path: ["textBody"] });
});

const manualBookingSchema = z.object({
  leadId: z.string().uuid(),
  tier: z.enum(["15-minute", "50-minute", "2-hour", "5-hour"]),
}).strict();

const bookingUpdateSchema = z.object({
  status: z.enum(["REQUESTED", "NEEDS_SCHEDULING", "CONFIRMED", "CANCELLED"]).optional(),
  tier: z.enum(["15-minute", "50-minute", "2-hour", "5-hour"]).optional(),
  scheduledAt: z.string().datetime().optional(),
  contactedAndAgreed: z.boolean().default(false),
}).strict();

const reviewSchema = z.object({
  status: z.enum(["REVIEWED", "PUBLISHED", "DECLINED"]),
  reflectionText: z.string().trim().max(2000).optional().default(""),
}).strict();

const tiers = {
  "15-minute": { service: "15-minute introductory call", durationMinutes: 15 },
  "50-minute": { service: "50-minute session", durationMinutes: 50 },
  "2-hour": { service: "2-hour session", durationMinutes: 120 },
  "5-hour": { service: "5-hour session", durationMinutes: 300 },
} as const;

export function createAdminRouter(config: AuthConfig) {
  const router = Router();
  router.use(requireStaff(config), requireRole("ADMIN", "STAFF"));

  router.get("/leads/export.csv", async (request, response, next) => {
    try {
      const leads = await prisma.lead.findMany({
        where: { archivedAt: null },
        orderBy: { createdAt: "desc" },
        include: {
          bookings: { orderBy: { createdAt: "asc" } },
          emails: { select: { category: true, status: true }, orderBy: { createdAt: "desc" } },
        },
      });
      const rows: unknown[][] = [[
        "Lead ID", "Name", "Email", "Phone", "Source", "Lead created at",
        "Preferred format", "Availability", "Preferred day", "Shared circumstances",
        "Contact permission", "Permission recorded at", "Session request", "Duration minutes",
        "Request status", "Agreed time", "Confirmation email status", "Latest follow-up email status",
      ]];
      const csvCell = (input: unknown) => {
        const value = input == null ? "" : Array.isArray(input) ? input.join("; ") : String(input);
        const spreadsheetSafe = /^[\s]*[=+@-]/.test(value) ? `'${value}` : value;
        return `"${spreadsheetSafe.replace(/"/g, '""')}"`;
      };
      for (const lead of leads) {
        const confirmation = lead.emails.find((email) => email.category === "request_confirmation" || email.category.endsWith("_confirmation"));
        const followUp = lead.emails.find((email) => email.category.startsWith("staff_follow_up"));
        const bookings = lead.bookings.length ? lead.bookings : [null];
        for (const booking of bookings) rows.push([
          lead.id, lead.name, lead.email, lead.phone, lead.source, lead.createdAt.toISOString(),
          lead.preferredFormat, lead.availability, lead.preferredDay, JSON.stringify(lead.circumstances ?? []),
          lead.contactConsent ? "Yes" : "No", lead.contactConsentAt?.toISOString(),
          booking?.service, booking?.durationMinutes, booking?.status, booking?.scheduledAt?.toISOString(),
          confirmation?.status, followUp?.status,
        ]);
      }
      await prisma.auditEvent.create({ data: {
        actorId: request.staff!.id, action: "leads.exported_csv", entityType: "lead",
      } });
      const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
      const dateStamp = new Date().toISOString().slice(0, 10);
      response.setHeader("Content-Type", "text/csv; charset=utf-8");
      response.setHeader("Content-Disposition", `attachment; filename="mindsupport-leads-${dateStamp}.csv"`);
      response.setHeader("Cache-Control", "no-store");
      return response.status(200).send(csv);
    } catch (error) { return next(error); }
  });

  router.get("/workspace", async (_request, response, next) => {
    try {
      const [leads, messages, subscribers] = await Promise.all([
        prisma.lead.findMany({
          orderBy: { createdAt: "desc" }, take: 300,
          include: {
            bookings: { orderBy: { createdAt: "desc" } },
            emails: {
              select: {
                id: true, category: true, subject: true, textBody: true, status: true,
                createdAt: true, sentAt: true, providerMessageId: true, lastErrorCode: true,
              },
              orderBy: { createdAt: "desc" }, take: 20,
            },
          },
        }),
        prisma.anonymousMessage.findMany({ orderBy: { createdAt: "desc" }, take: 300 }),
        prisma.subscriber.findMany({ where: { unsubscribedAt: null }, orderBy: { createdAt: "desc" }, take: 300 }),
      ]);
      return response.json({
        leads: leads.map((lead) => ({
          id: lead.id, name: lead.name, email: lead.email, phone: lead.phone || "", source: lead.source,
          archivedAt: lead.archivedAt?.toISOString() || null,
          contactConsent: lead.contactConsent,
          createdAt: lead.createdAt.toISOString(), preferredFormat: lead.preferredFormat,
          availability: lead.availability, preferredDay: lead.preferredDay,
          circumstances: Array.isArray(lead.circumstances) ? lead.circumstances : [],
          emails: lead.emails.map((email) => ({
            id: email.id, category: email.category, subject: email.subject,
            textBody: email.textBody, status: email.status, createdAt: email.createdAt.toISOString(),
            sentAt: email.sentAt?.toISOString() || null, providerMessageId: email.providerMessageId,
            lastErrorCode: email.lastErrorCode,
          })),
        })),
        bookings: leads.flatMap((lead) => lead.bookings.map((booking) => ({
          id: booking.id, leadId: lead.id, service: booking.service, archivedAt: booking.archivedAt?.toISOString() || null,
          date: booking.scheduledAt?.toISOString() || "", status: booking.status,
        }))),
        messages: messages.map((message) => ({
          id: message.id, text: message.text, createdAt: message.createdAt.toISOString(),
          source: message.campaignSource || "Anonymous website", publishConsent: message.publishConsent,
          status: message.status, reflectionText: message.reflectionText || "",
        })),
        subscribers: subscribers.map((subscriber) => ({
          id: subscriber.id, email: subscriber.email, source: subscriber.source,
          consentGiven: subscriber.consentGiven, consentAt: subscriber.consentAt.toISOString(),
          createdAt: subscriber.createdAt.toISOString(),
        })),
      });
    } catch (error) { return next(error); }
  });

  router.get("/analytics", async (_request, response, next) => {
    try {
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const [leadCount, recentLeadCount, bookingCount, recentBookingCount, messageCount, publishedCount, subscriberCount, leadsBySource, bookingsByStatus] = await Promise.all([
        prisma.lead.count({ where: { archivedAt: null } }),
        prisma.lead.count({ where: { archivedAt: null, createdAt: { gte: since } } }),
        prisma.booking.count({ where: { archivedAt: null } }),
        prisma.booking.count({ where: { archivedAt: null, createdAt: { gte: since } } }),
        prisma.anonymousMessage.count(),
        prisma.anonymousMessage.count({ where: { status: "PUBLISHED" } }),
        prisma.subscriber.count({ where: { unsubscribedAt: null } }),
        prisma.lead.groupBy({ by: ["source"], where: { archivedAt: null }, _count: { _all: true }, orderBy: { _count: { source: "desc" } }, take: 10 }),
        prisma.booking.groupBy({ by: ["status"], where: { archivedAt: null }, _count: { _all: true } }),
      ]);
      return response.json({
        periodDays: 30,
        totals: { leads: leadCount, newLeads: recentLeadCount, bookings: bookingCount, newBookings: recentBookingCount, anonymousMessages: messageCount, publishedReflections: publishedCount, subscribers: subscriberCount },
        leadsBySource: leadsBySource.map((row) => ({ source: row.source, count: row._count._all })),
        bookingsByStatus: bookingsByStatus.map((row) => ({ status: row.status, count: row._count._all })),
        traffic: { connected: false },
      });
    } catch (error) { return next(error); }
  });

  router.post("/leads", async (request, response, next) => {
    try {
      const parsed = manualLeadSchema.safeParse(request.body);
      if (!parsed.success) return response.status(400).json({ error: "Enter a name and valid email address." });
      const result = await idempotentMutation(request, "admin.manual-lead", parsed.data, async (tx) => {
        const lead = await tx.lead.create({ data: {
          name: parsed.data.name, email: parsed.data.email, phone: parsed.data.phone || null,
          source: parsed.data.source,
          contactConsent: true,
          contactConsentAt: new Date(),
        } });
        await tx.auditEvent.create({ data: {
          actorId: request.staff!.id, action: "lead.created_manually", entityType: "lead", entityId: lead.id,
        } });
        return { status: 201, resourceId: lead.id, body: { ok: true, id: lead.id } };
      });
      return response.status(result.status).json(result.body);
    } catch (error) { return next(error); }
  });

  router.patch("/leads/:id", async (request, response, next) => {
    try {
      const leadId = z.string().uuid().safeParse(request.params.id);
      const parsed = leadUpdateSchema.safeParse(request.body);
      if (!leadId.success || !parsed.success) return response.status(400).json({ error: "Check the lead name, email, phone, and source." });
      const current = await prisma.lead.findUnique({ where: { id: leadId.data }, select: { id: true, email: true, contactConsent: true } });
      if (!current) return response.status(404).json({ error: "Lead not found." });
      const updated = await prisma.$transaction(async (tx) => {
        const lead = await tx.lead.update({ where: { id: leadId.data }, data: {
          name: parsed.data.name, email: parsed.data.email, phone: parsed.data.phone || null, source: parsed.data.source,
          ...(current.email !== parsed.data.email ? { contactConsent: false, contactConsentAt: null } : {}),
        } });
        if (current.email !== parsed.data.email) {
          await tx.auditEvent.create({ data: {
            actorId: request.staff!.id, action: "lead.email_changed_contact_permission_cleared",
            entityType: "lead", entityId: lead.id,
          } });
        }
        await tx.auditEvent.create({ data: {
          actorId: request.staff!.id, action: "lead.updated", entityType: "lead", entityId: lead.id,
        } });
        return lead;
      });
      return response.json({ ok: true, id: updated.id });
    } catch (error) { return next(error); }
  });

  router.patch("/leads/:id/archive", async (request, response, next) => {
    try {
      const leadId = z.string().uuid().safeParse(request.params.id);
      const parsed = z.object({ archived: z.boolean() }).strict().safeParse(request.body);
      if (!leadId.success || !parsed.success) return response.status(400).json({ error: "Invalid lead archive request." });
      const lead = await prisma.$transaction(async (tx) => {
        const updated = await tx.lead.update({ where: { id: leadId.data }, data: { archivedAt: parsed.data.archived ? new Date() : null } });
        await tx.auditEvent.create({ data: { actorId: request.staff!.id, action: parsed.data.archived ? "lead.archived" : "lead.restored", entityType: "lead", entityId: updated.id } });
        return updated;
      });
      return response.json({ ok: true, id: lead.id, archivedAt: lead.archivedAt?.toISOString() || null });
    } catch (error) { return next(error); }
  });

  router.post("/leads/:id/follow-up", async (request, response, next) => {
    try {
      const leadId = z.string().uuid().safeParse(request.params.id);
      const queryTemplate = z.enum(["free_call", "session_request", "availability", "custom"]).catch("custom").parse(request.query.templateKey);
      const parsed = followUpEmailSchema.safeParse({
        ...request.body,
        templateKey: request.body?.templateKey ?? queryTemplate,
      });
      if (!leadId.success || !parsed.success) return response.status(400).json({ error: "Enter an email subject and message." });
      const lead = await prisma.lead.findUnique({ where: { id: leadId.data }, select: { id: true, email: true, contactConsent: true } });
      if (!lead) return response.status(404).json({ error: "Lead not found." });
      if (!lead.contactConsent) return response.status(409).json({ error: "Contact permission has not been recorded for this lead." });
      const attachments = parsed.data.attachments.map(validatePdfAttachment);
      if (attachments.some((attachment) => attachment === null)) return response.status(400).json({ error: "Attach a valid PDF file up to 5 MB." });
      const validAttachments = attachments.filter((attachment): attachment is NonNullable<typeof attachment> => attachment !== null);
      const preset = followUpTemplate(parsed.data.templateKey as FollowUpTemplateKey);
      const subject = parsed.data.subject || preset!.subject;
      const textBody = parsed.data.textBody || preset!.textBody;
      const result = await idempotentMutation(request, "admin.lead-follow-up-email", { leadId: lead.id, ...parsed.data }, async (tx) => {
        const email = await tx.outboundEmail.create({ data: {
          leadId: lead.id,
          toEmail: lead.email,
          idempotencyKey: `staff-follow-up:${randomUUID()}`,
          category: `staff_follow_up:${parsed.data.templateKey}`,
          subject,
          textBody,
          attachments: validAttachments,
        } });
        await tx.auditEvent.create({ data: {
          actorId: request.staff!.id, action: "lead.follow_up_email_queued",
          entityType: "lead", entityId: lead.id,
        } });
        return { status: 202, resourceId: email.id, body: { ok: true, id: email.id, status: "queued" } };
      });
      return response.status(result.status).json(result.body);
    } catch (error) { return next(error); }
  });

  router.post("/bookings", async (request, response, next) => {
    try {
      const parsed = manualBookingSchema.safeParse(request.body);
      if (!parsed.success) return response.status(400).json({ error: "Select a lead and a session tier." });
      const result = await idempotentMutation(request, "admin.manual-booking", parsed.data, async (tx) => {
        const lead = await tx.lead.findUnique({ where: { id: parsed.data.leadId }, select: { id: true } });
        if (!lead) return Promise.reject(Object.assign(new Error("Lead not found."), { status: 404 }));
        const tier = tiers[parsed.data.tier];
        const booking = await tx.booking.create({ data: {
          leadId: lead.id, service: tier.service, durationMinutes: tier.durationMinutes,
          amountKobo: null, status: "NEEDS_SCHEDULING",
        } });
        await tx.auditEvent.create({ data: {
          actorId: request.staff!.id, action: "booking.created_manually", entityType: "booking", entityId: booking.id,
        } });
        return { status: 201, resourceId: booking.id, body: { ok: true, id: booking.id } };
      });
      return response.status(result.status).json(result.body);
    } catch (error) { return next(error); }
  });

  router.patch("/bookings/:id", async (request, response, next) => {
    try {
      const bookingId = z.string().uuid().safeParse(request.params.id);
      const parsed = bookingUpdateSchema.safeParse(request.body);
      if (!bookingId.success || !parsed.success) return response.status(400).json({ error: "Check the booking status and agreed time." });
      const nextStatus = parsed.data.status ?? "NEEDS_SCHEDULING";
      if (nextStatus === "CONFIRMED" && (!parsed.data.scheduledAt || !parsed.data.contactedAndAgreed)) {
        return response.status(400).json({ error: "Contact the client and agree a time before confirming this request." });
      }
      const current = await prisma.booking.findUnique({ where: { id: bookingId.data } });
      if (!current) return response.status(404).json({ error: "Booking request not found." });
      const updated = await prisma.$transaction(async (tx) => {
        const booking = await tx.booking.update({
          where: { id: bookingId.data },
          data: {
            ...(parsed.data.status ? { status: nextStatus } : {}),
            ...(parsed.data.tier ? {
              service: tiers[parsed.data.tier].service,
              durationMinutes: tiers[parsed.data.tier].durationMinutes,
            } : {}),
            ...(parsed.data.scheduledAt ? { scheduledAt: new Date(parsed.data.scheduledAt) } : {}),
            ...(nextStatus === "CANCELLED" || (parsed.data.status && nextStatus !== "CONFIRMED" && !parsed.data.scheduledAt) ? { scheduledAt: null } : {}),
          },
        });
        await tx.auditEvent.create({ data: {
          actorId: request.staff!.id, action: parsed.data.status ? `booking.${nextStatus.toLowerCase()}` : parsed.data.tier ? "booking.details_updated" : "booking.schedule_updated",
          entityType: "booking", entityId: booking.id,
        } });
        return booking;
      });
      return response.json({ ok: true, id: updated.id, status: updated.status, scheduledAt: updated.scheduledAt?.toISOString() || null });
    } catch (error) { return next(error); }
  });

  router.patch("/bookings/:id/archive", async (request, response, next) => {
    try {
      const bookingId = z.string().uuid().safeParse(request.params.id);
      const parsed = z.object({ archived: z.boolean() }).strict().safeParse(request.body);
      if (!bookingId.success || !parsed.success) return response.status(400).json({ error: "Invalid booking archive request." });
      const booking = await prisma.$transaction(async (tx) => {
        const updated = await tx.booking.update({ where: { id: bookingId.data }, data: { archivedAt: parsed.data.archived ? new Date() : null } });
        await tx.auditEvent.create({ data: { actorId: request.staff!.id, action: parsed.data.archived ? "booking.archived" : "booking.restored", entityType: "booking", entityId: updated.id } });
        return updated;
      });
      return response.json({ ok: true, id: booking.id, archivedAt: booking.archivedAt?.toISOString() || null });
    } catch (error) { return next(error); }
  });

  router.patch("/messages/:id", async (request, response, next) => {
    try {
      const messageId = z.string().uuid().safeParse(request.params.id);
      const parsed = reviewSchema.safeParse(request.body);
      if (!messageId.success || !parsed.success) return response.status(400).json({ error: "Invalid message review." });
      if (parsed.data.status === "PUBLISHED" && !parsed.data.reflectionText.trim()) {
        return response.status(400).json({ error: "Review the public reflection text before publishing." });
      }
      const current = await prisma.anonymousMessage.findUnique({ where: { id: messageId.data } });
      if (!current) return response.status(404).json({ error: "Message not found." });
      if (parsed.data.status === "PUBLISHED" && !current.publishConsent) {
        return response.status(409).json({ error: "Publication consent is not recorded." });
      }
      const updated = await prisma.$transaction(async (tx) => {
        const message = await tx.anonymousMessage.update({
          where: { id: messageId.data },
          data: {
            status: parsed.data.status,
            reflectionText: parsed.data.reflectionText,
          },
        });
        await tx.auditEvent.create({ data: {
          actorId: request.staff!.id, action: `anonymous_message.${parsed.data.status.toLowerCase()}`,
          entityType: "anonymous_message", entityId: message.id,
        } });
        return message;
      });
      return response.json({ ok: true, id: updated.id, status: updated.status });
    } catch (error) { return next(error); }
  });

  router.delete("/messages/:id", async (request, response, next) => {
    try {
      const messageId = z.string().uuid().safeParse(request.params.id);
      if (!messageId.success) return response.status(400).json({ error: "Invalid message." });
      const current = await prisma.anonymousMessage.findUnique({ where: { id: messageId.data }, select: { id: true } });
      if (!current) return response.status(404).json({ error: "Message not found." });
      await prisma.$transaction(async (tx) => {
        await tx.auditEvent.create({ data: { actorId: request.staff!.id, action: "anonymous_message.deleted", entityType: "anonymous_message", entityId: current.id } });
        await tx.anonymousMessage.delete({ where: { id: current.id } });
      });
      return response.json({ ok: true, id: current.id });
    } catch (error) { return next(error); }
  });

  router.delete("/subscribers/:id", async (request, response, next) => {
    try {
      const subscriberId = z.string().uuid().safeParse(request.params.id);
      if (!subscriberId.success) return response.status(400).json({ error: "Invalid subscriber." });
      const current = await prisma.subscriber.findUnique({ where: { id: subscriberId.data }, select: { id: true } });
      if (!current) return response.status(404).json({ error: "Subscriber not found." });
      await prisma.$transaction(async (tx) => {
        await tx.auditEvent.create({ data: { actorId: request.staff!.id, action: "subscriber.deleted", entityType: "subscriber", entityId: current.id } });
        await tx.subscriber.delete({ where: { id: current.id } });
      });
      return response.json({ ok: true, id: current.id });
    } catch (error) { return next(error); }
  });

  router.post("/bookings/:id/payment-link", (_request, response) => {
    return response.status(503).json({ error: "Paystack checkout is not connected yet. No payment link was created." });
  });

  return router;
}

export function adminApiErrorHandler(error: unknown, _request: Request, response: Response, _next: NextFunction) {
  const status = error && typeof error === "object" && "status" in error && typeof error.status === "number" ? error.status : 500;
  if (status >= 500) console.error("Admin API request failed");
  const message = error instanceof Error && status < 500 ? error.message : "An unexpected error occurred. Please try again later.";
  return response.status(status).json({ error: message });
}
