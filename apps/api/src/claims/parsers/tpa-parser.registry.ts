import { Injectable } from '@nestjs/common';
import { TpaFormat } from '@prisma/client';
import { ClaimFileParser } from './claim-parser.interface';
import { TpaOneParser } from './tpa-one.parser';
import { TpaTwoParser } from './tpa-two.parser';

@Injectable()
export class TpaParserRegistry {
  private readonly parsers = new Map<TpaFormat, ClaimFileParser>([
    [TpaFormat.TPA_ONE, new TpaOneParser()],
    [TpaFormat.TPA_TWO, new TpaTwoParser()],
  ]);

  getParser(format: TpaFormat): ClaimFileParser {
    const parser = this.parsers.get(format);
    if (!parser) {
      throw new Error(`No parser registered for TPA format ${format}`);
    }
    return parser;
  }
}
