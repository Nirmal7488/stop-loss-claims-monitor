import { ClaimStatus, TpaFormat } from '@prisma/client';
import { parse } from 'csv-parse/sync';
import {
  ClaimFileParser,
  NormalizedClaimRow,
  ParsedClaimFile,
  RowParseFailure,
} from './claim-parser.interface';
import {
  parseCurrencyAmount,
  parseMmDdYyyy,
  parseNonNegativeInt,
} from './parse-helpers';

const REQUIRED_COLUMNS = [
  'Claim ID',
  'Adj Seq',
  'Member ID',
  'Service Date',
  'Paid Date',
  'Paid Amount',
  'Status',
  'Diagnosis Code',
] as const;

export class TpaOneParser implements ClaimFileParser {
  readonly format = TpaFormat.TPA_ONE;

  canParse(_fileName: string, content: string): boolean {
    const firstLine = content.split(/\r?\n/, 1)[0] ?? '';
    return firstLine.includes('Claim ID') && firstLine.includes('Adj Seq');
  }

  parse(content: string): ParsedClaimFile {
    const records = parse(content, {
      columns: false,
      skip_empty_lines: false,
      relax_column_count: true,
    }) as string[][];

    if (records.length === 0) {
      return { tpaFormat: this.format, totalRows: 0, rows: [], failures: [] };
    }

    const header = records[0].map((col) => col.trim());
    const colIndex = new Map<string, number>();
    header.forEach((name, idx) => colIndex.set(name, idx));

    const missing = REQUIRED_COLUMNS.filter((col) => !colIndex.has(col));
    if (missing.length > 0) {
      return {
        tpaFormat: this.format,
        totalRows: 0,
        rows: [],
        failures: [
          {
            rowNumber: 1,
            rawRow: { header },
            reason: `Missing required TPA One columns: ${missing.join(', ')}`,
          },
        ],
      };
    }

    const rows: NormalizedClaimRow[] = [];
    const failures: RowParseFailure[] = [];
    let totalRows = 0;

    for (let i = 1; i < records.length; i++) {
      const rowNumber = i + 1;
      const cells = records[i];

      // Skip blank lines
      if (cells.length === 0 || (cells.length === 1 && cells[0].trim() === '')) {
        continue;
      }

      const rawClaimId = (cells[colIndex.get('Claim ID')!] ?? '').trim();
      // Summary/trailer rows are not claims
      if (rawClaimId.toUpperCase() === 'TRAILER') {
        continue;
      }

      totalRows++;
      const rawRowObj: Record<string, unknown> = {};
      header.forEach((col, idx) => {
        rawRowObj[col] = cells[idx] ?? '';
      });

      if (cells.length !== header.length) {
        failures.push({
          rowNumber,
          rawRow: rawRowObj,
          reason: `Expected ${header.length} columns, got ${cells.length}`,
        });
        continue;
      }

      const rawVersion = (cells[colIndex.get('Adj Seq')!] ?? '').trim();
      const rawMember = (cells[colIndex.get('Member ID')!] ?? '').trim();
      const rawServiceDate = (cells[colIndex.get('Service Date')!] ?? '').trim();
      const rawPaidDate = (cells[colIndex.get('Paid Date')!] ?? '').trim();
      const rawAmountStr = (cells[colIndex.get('Paid Amount')!] ?? '').trim();
      const rawStatus = (cells[colIndex.get('Status')!] ?? '').trim().toUpperCase();
      const rawDiagnosis = (cells[colIndex.get('Diagnosis Code')!] ?? '').trim();

      if (!rawClaimId) {
        failures.push({ rowNumber, rawRow: rawRowObj, reason: 'Missing Claim ID' });
        continue;
      }

      const versionNumber = parseNonNegativeInt(rawVersion);
      if (versionNumber === null) {
        failures.push({
          rowNumber,
          rawRow: rawRowObj,
          reason: `Invalid Adj Seq "${rawVersion}"`,
        });
        continue;
      }

      if (!rawMember) {
        failures.push({ rowNumber, rawRow: rawRowObj, reason: 'Missing Member ID' });
        continue;
      }

      const serviceDate = parseMmDdYyyy(rawServiceDate);
      if (!serviceDate) {
        failures.push({
          rowNumber,
          rawRow: rawRowObj,
          reason: `Invalid Service Date "${rawServiceDate}" (expected MM/DD/YYYY)`,
        });
        continue;
      }

      const paidDate = parseMmDdYyyy(rawPaidDate);
      if (!paidDate) {
        failures.push({
          rowNumber,
          rawRow: rawRowObj,
          reason: `Invalid Paid Date "${rawPaidDate}" (expected MM/DD/YYYY)`,
        });
        continue;
      }

      const rawAmount = parseCurrencyAmount(rawAmountStr);
      if (rawAmount === null) {
        failures.push({
          rowNumber,
          rawRow: rawRowObj,
          reason: `Invalid Paid Amount "${rawAmountStr}"`,
        });
        continue;
      }

      let status: ClaimStatus;
      if (rawStatus === 'PAID') {
        status = ClaimStatus.PAID;
      } else if (rawStatus === 'REVERSED') {
        status = ClaimStatus.REVERSED;
      } else {
        failures.push({
          rowNumber,
          rawRow: rawRowObj,
          reason: `Unsupported Status "${rawStatus}"`,
        });
        continue;
      }

      rows.push({
        rowNumber,
        claimNumber: rawClaimId,
        versionNumber,
        memberCode: rawMember,
        serviceDate,
        paidDate,
        rawAmount,
        status,
        diagnosisCode: rawDiagnosis || null,
        rawPayload: rawRowObj,
      });
    }

    return { tpaFormat: this.format, totalRows, rows, failures };
  }
}
