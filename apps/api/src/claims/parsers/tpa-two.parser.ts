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
  parseIsoDate,
  parseNonNegativeInt,
} from './parse-helpers';

const REQUIRED_COLUMNS = [
  'claim_number',
  'version',
  'member',
  'dos',
  'paid_dt',
  'amount',
  'claim_status',
] as const;

export class TpaTwoParser implements ClaimFileParser {
  readonly format = TpaFormat.TPA_TWO;

  canParse(_fileName: string, content: string): boolean {
    const firstLines = content.split(/\r?\n/, 3).join('\n');
    return (
      firstLines.startsWith('# TPA Two') ||
      firstLines.includes('claim_number')
    );
  }

  parse(content: string): ParsedClaimFile {
    const rawLines = content.split(/\r?\n/);

    // Track exact 1-based file line numbers while skipping leading # comments
    let headerLineIdx = -1;
    for (let i = 0; i < rawLines.length; i++) {
      const trimmed = rawLines[i].trim();
      if (!trimmed || trimmed.startsWith('#')) {
        continue;
      }
      headerLineIdx = i;
      break;
    }

    if (headerLineIdx === -1) {
      return { tpaFormat: this.format, totalRows: 0, rows: [], failures: [] };
    }

    const csvSlice = rawLines.slice(headerLineIdx).join('\n');
    const records = parse(csvSlice, {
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
            rowNumber: headerLineIdx + 1,
            rawRow: { header },
            reason: `Missing required TPA Two columns: ${missing.join(', ')}`,
          },
        ],
      };
    }

    const rows: NormalizedClaimRow[] = [];
    const failures: RowParseFailure[] = [];
    let totalRows = 0;

    for (let i = 1; i < records.length; i++) {
      const rowNumber = headerLineIdx + i + 1;
      const cells = records[i];

      if (cells.length === 0 || (cells.length === 1 && cells[0].trim() === '')) {
        continue;
      }

      const firstCell = (cells[0] ?? '').trim();
      if (firstCell.startsWith('#') || firstCell.toUpperCase() === 'TRAILER') {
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

      const rawClaimId = (cells[colIndex.get('claim_number')!] ?? '').trim();
      const rawVersion = (cells[colIndex.get('version')!] ?? '').trim();
      const rawMember = (cells[colIndex.get('member')!] ?? '').trim();
      const rawServiceDate = (cells[colIndex.get('dos')!] ?? '').trim();
      const rawPaidDate = (cells[colIndex.get('paid_dt')!] ?? '').trim();
      const rawAmountStr = (cells[colIndex.get('amount')!] ?? '').trim();
      const rawStatus = (cells[colIndex.get('claim_status')!] ?? '')
        .trim()
        .toUpperCase();

      if (!rawClaimId) {
        failures.push({
          rowNumber,
          rawRow: rawRowObj,
          reason: 'Missing claim_number',
        });
        continue;
      }

      const versionNumber = parseNonNegativeInt(rawVersion);
      if (versionNumber === null) {
        failures.push({
          rowNumber,
          rawRow: rawRowObj,
          reason: `Invalid version "${rawVersion}"`,
        });
        continue;
      }

      if (!rawMember) {
        failures.push({ rowNumber, rawRow: rawRowObj, reason: 'Missing member' });
        continue;
      }

      const serviceDate = parseIsoDate(rawServiceDate);
      if (!serviceDate) {
        failures.push({
          rowNumber,
          rawRow: rawRowObj,
          reason: `Invalid dos "${rawServiceDate}" (expected YYYY-MM-DD)`,
        });
        continue;
      }

      const paidDate = parseIsoDate(rawPaidDate);
      if (!paidDate) {
        failures.push({
          rowNumber,
          rawRow: rawRowObj,
          reason: `Invalid paid_dt "${rawPaidDate}" (expected YYYY-MM-DD)`,
        });
        continue;
      }

      const rawAmount = parseCurrencyAmount(rawAmountStr);
      if (rawAmount === null) {
        failures.push({
          rowNumber,
          rawRow: rawRowObj,
          reason: `Invalid amount "${rawAmountStr}"`,
        });
        continue;
      }

      let status: ClaimStatus;
      if (rawStatus === 'P' || rawStatus === 'PAID') {
        status = ClaimStatus.PAID;
      } else if (rawStatus === 'V' || rawStatus === 'VOID' || rawStatus === 'VOIDED') {
        status = ClaimStatus.VOIDED;
      } else {
        failures.push({
          rowNumber,
          rawRow: rawRowObj,
          reason: `Unsupported claim_status "${rawStatus}"`,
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
        diagnosisCode: null,
        rawPayload: rawRowObj,
      });
    }

    return { tpaFormat: this.format, totalRows, rows, failures };
  }
}
