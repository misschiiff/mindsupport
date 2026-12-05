ALTER TABLE "Lead" ADD COLUMN "archivedAt" TIMESTAMPTZ(6);
ALTER TABLE "Booking" ADD COLUMN "archivedAt" TIMESTAMPTZ(6);

CREATE INDEX "Lead_archivedAt_createdAt_idx" ON "Lead"("archivedAt", "createdAt");
CREATE INDEX "Booking_archivedAt_createdAt_idx" ON "Booking"("archivedAt", "createdAt");
