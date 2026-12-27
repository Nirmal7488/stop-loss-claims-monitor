-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ANALYST', 'BROKER');

-- CreateEnum
CREATE TYPE "TpaFormat" AS ENUM ('TPA_ONE', 'TPA_TWO');

-- CreateEnum
CREATE TYPE "UploadStatus" AS ENUM ('PENDING', 'COMPLETED', 'COMPLETED_WITH_ERRORS', 'FAILED');

-- CreateEnum
CREATE TYPE "ClaimStatus" AS ENUM ('PAID', 'REVERSED', 'VOIDED');

-- CreateEnum
CREATE TYPE "AlertThreshold" AS ENUM ('PCT_50', 'PCT_75', 'PCT_100');

-- CreateEnum
CREATE TYPE "AlertStatus" AS ENUM ('OPEN', 'ACKNOWLEDGED');

-- CreateTable
CREATE TABLE "Brokerage" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Brokerage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "brokerageId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployerGroup" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "brokerageId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployerGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Member" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "memberCode" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "dateOfBirth" DATE NOT NULL,
    "relationship" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Policy" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "policyStart" DATE NOT NULL,
    "policyEnd" DATE NOT NULL,
    "specificDeductible" DECIMAL(14,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Policy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LaserDeductible" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "policyId" TEXT NOT NULL,
    "specificDeductible" DECIMAL(14,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LaserDeductible_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClaimUpload" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileHash" TEXT NOT NULL,
    "tpaFormat" "TpaFormat" NOT NULL,
    "status" "UploadStatus" NOT NULL DEFAULT 'PENDING',
    "totalRows" INTEGER NOT NULL DEFAULT 0,
    "successfulRows" INTEGER NOT NULL DEFAULT 0,
    "failedRows" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClaimUpload_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FailedClaimRow" (
    "id" TEXT NOT NULL,
    "uploadId" TEXT NOT NULL,
    "rowNumber" INTEGER NOT NULL,
    "rawRow" JSONB NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FailedClaimRow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Claim" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "claimNumber" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "policyId" TEXT,
    "currentVersion" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Claim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClaimVersion" (
    "id" TEXT NOT NULL,
    "claimId" TEXT NOT NULL,
    "uploadId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "serviceDate" DATE NOT NULL,
    "paidDate" DATE NOT NULL,
    "rawAmount" DECIMAL(14,2) NOT NULL,
    "effectiveAmount" DECIMAL(14,2) NOT NULL,
    "status" "ClaimStatus" NOT NULL,
    "diagnosisCode" TEXT,
    "rawPayload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClaimVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Alert" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "policyId" TEXT NOT NULL,
    "threshold" "AlertThreshold" NOT NULL,
    "spendAtTrigger" DECIMAL(14,2) NOT NULL,
    "deductibleAtTrigger" DECIMAL(14,2) NOT NULL,
    "status" "AlertStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Alert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlertAcknowledgement" (
    "id" TEXT NOT NULL,
    "alertId" TEXT NOT NULL,
    "acknowledgedById" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AlertAcknowledgement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Brokerage_name_key" ON "Brokerage"("name");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_brokerageId_idx" ON "User"("brokerageId");

-- CreateIndex
CREATE INDEX "EmployerGroup_brokerageId_idx" ON "EmployerGroup"("brokerageId");

-- CreateIndex
CREATE INDEX "Member_groupId_idx" ON "Member"("groupId");

-- CreateIndex
CREATE UNIQUE INDEX "Member_groupId_memberCode_key" ON "Member"("groupId", "memberCode");

-- CreateIndex
CREATE INDEX "Policy_groupId_policyStart_policyEnd_idx" ON "Policy"("groupId", "policyStart", "policyEnd");

-- CreateIndex
CREATE UNIQUE INDEX "Policy_groupId_policyStart_key" ON "Policy"("groupId", "policyStart");

-- CreateIndex
CREATE INDEX "LaserDeductible_groupId_idx" ON "LaserDeductible"("groupId");

-- CreateIndex
CREATE UNIQUE INDEX "LaserDeductible_memberId_policyId_key" ON "LaserDeductible"("memberId", "policyId");

-- CreateIndex
CREATE INDEX "ClaimUpload_groupId_createdAt_idx" ON "ClaimUpload"("groupId", "createdAt");

-- CreateIndex
CREATE INDEX "ClaimUpload_fileHash_idx" ON "ClaimUpload"("fileHash");

-- CreateIndex
CREATE INDEX "FailedClaimRow_uploadId_idx" ON "FailedClaimRow"("uploadId");

-- CreateIndex
CREATE INDEX "Claim_memberId_policyId_idx" ON "Claim"("memberId", "policyId");

-- CreateIndex
CREATE UNIQUE INDEX "Claim_groupId_claimNumber_key" ON "Claim"("groupId", "claimNumber");

-- CreateIndex
CREATE INDEX "ClaimVersion_uploadId_idx" ON "ClaimVersion"("uploadId");

-- CreateIndex
CREATE UNIQUE INDEX "ClaimVersion_claimId_versionNumber_key" ON "ClaimVersion"("claimId", "versionNumber");

-- CreateIndex
CREATE INDEX "Alert_groupId_status_createdAt_idx" ON "Alert"("groupId", "status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Alert_memberId_policyId_threshold_key" ON "Alert"("memberId", "policyId", "threshold");

-- CreateIndex
CREATE UNIQUE INDEX "AlertAcknowledgement_alertId_key" ON "AlertAcknowledgement"("alertId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_brokerageId_fkey" FOREIGN KEY ("brokerageId") REFERENCES "Brokerage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployerGroup" ADD CONSTRAINT "EmployerGroup_brokerageId_fkey" FOREIGN KEY ("brokerageId") REFERENCES "Brokerage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Member" ADD CONSTRAINT "Member_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "EmployerGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Policy" ADD CONSTRAINT "Policy_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "EmployerGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaserDeductible" ADD CONSTRAINT "LaserDeductible_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "EmployerGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaserDeductible" ADD CONSTRAINT "LaserDeductible_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaserDeductible" ADD CONSTRAINT "LaserDeductible_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "Policy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClaimUpload" ADD CONSTRAINT "ClaimUpload_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "EmployerGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClaimUpload" ADD CONSTRAINT "ClaimUpload_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FailedClaimRow" ADD CONSTRAINT "FailedClaimRow_uploadId_fkey" FOREIGN KEY ("uploadId") REFERENCES "ClaimUpload"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Claim" ADD CONSTRAINT "Claim_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "EmployerGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Claim" ADD CONSTRAINT "Claim_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Claim" ADD CONSTRAINT "Claim_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "Policy"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClaimVersion" ADD CONSTRAINT "ClaimVersion_claimId_fkey" FOREIGN KEY ("claimId") REFERENCES "Claim"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClaimVersion" ADD CONSTRAINT "ClaimVersion_uploadId_fkey" FOREIGN KEY ("uploadId") REFERENCES "ClaimUpload"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "EmployerGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "Policy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertAcknowledgement" ADD CONSTRAINT "AlertAcknowledgement_alertId_fkey" FOREIGN KEY ("alertId") REFERENCES "Alert"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertAcknowledgement" ADD CONSTRAINT "AlertAcknowledgement_acknowledgedById_fkey" FOREIGN KEY ("acknowledgedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

