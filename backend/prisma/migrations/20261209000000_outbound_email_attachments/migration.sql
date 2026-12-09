ALTER TABLE "OutboundEmail"
ADD COLUMN "attachments" JSONB NOT NULL DEFAULT '[]'::jsonb;
