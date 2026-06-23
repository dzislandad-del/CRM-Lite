-- CreateTable
CREATE TABLE "segment_leads" (
    "segmentId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "segment_leads_pkey" PRIMARY KEY ("segmentId","leadId")
);

-- AddForeignKey
ALTER TABLE "segment_leads" ADD CONSTRAINT "segment_leads_segmentId_fkey" FOREIGN KEY ("segmentId") REFERENCES "segments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "segment_leads" ADD CONSTRAINT "segment_leads_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
