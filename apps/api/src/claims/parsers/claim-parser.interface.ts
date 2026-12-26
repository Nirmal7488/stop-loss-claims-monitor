import { ClaimStatus, TpaFormat } from '@prisma/client';

export interface NormalizedClaimRow {
  rowNumber: number;
  claimNumber: string;
  versionNumber: number;
  memberCode: string;
  serviceDate: Date;
  paidDate: Date;
  rawAmount: string;
  status: ClaimStatus;
  diagnosisCode: string | null;
  rawPayload: Record<string, unknown>;
}

export interface RowParseFailure {
  rowNumber: number;
  rawRow: Record<string, unknown>;
  reason: string;
}

export interface ParsedClaimFile {
  tpaFormat: TpaFormat;
  totalRows: number;
  rows: NormalizedClaimRow[];
  failures: RowParseFailure[];
}

export interface ClaimFileParser {
  readonly format: TpaFormat;
  canParse(fileName: string, content: string): boolean;
  parse(content: string): ParsedClaimFile;
}
