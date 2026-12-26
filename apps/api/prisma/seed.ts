import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { parse } from 'csv-parse/sync';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

interface PolicyCsvRow {
  group_id: string;
  group_name: string;
  policy_start: string;
  policy_end: string;
  specific_deductible: string;
}

interface MemberCsvRow {
  group_id: string;
  member_id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  relationship: string;
}

interface LaserCsvRow {
  group_id: string;
  member_id: string;
  policy_start: string;
  specific_deductible: string;
}

function resolveDataDir(): string {
  if (process.env.DATA_DIR && fs.existsSync(process.env.DATA_DIR)) {
    return process.env.DATA_DIR;
  }
  const candidates = [
    path.resolve(__dirname, '../../../data'),
    path.resolve(process.cwd(), 'data'),
    path.resolve(process.cwd(), '../../data'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error('Could not locate assessment data/ directory');
}

function readCsv<T>(filePath: string): T[] {
  const content = fs.readFileSync(filePath, 'utf-8');
  return parse(content, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as T[];
}

async function main(): Promise<void> {
  const dataDir = resolveDataDir();
  const devPassword = process.env.SEED_DEFAULT_PASSWORD ?? 'DevPassword123!';
  const passwordHash = await bcrypt.hash(devPassword, 10);

  // 1. Seed Brokerages
  const brokerageA = await prisma.brokerage.upsert({
    where: { name: 'Apex Benefits Brokerage' },
    update: {},
    create: { name: 'Apex Benefits Brokerage' },
  });

  const brokerageB = await prisma.brokerage.upsert({
    where: { name: 'Beacon Risk Advisors' },
    update: {},
    create: { name: 'Beacon Risk Advisors' },
  });

  // 2. Seed Users (from PERSONAS.md)
  await prisma.user.upsert({
    where: { email: 'analyst@example.test' },
    update: {
      fullName: 'Stop-Loss Analyst',
      role: UserRole.ANALYST,
      brokerageId: null,
    },
    create: {
      email: 'analyst@example.test',
      passwordHash,
      fullName: 'Stop-Loss Analyst',
      role: UserRole.ANALYST,
      brokerageId: null,
    },
  });

  await prisma.user.upsert({
    where: { email: 'broker.a@example.test' },
    update: {
      fullName: 'Broker A',
      role: UserRole.BROKER,
      brokerageId: brokerageA.id,
    },
    create: {
      email: 'broker.a@example.test',
      passwordHash,
      fullName: 'Broker A',
      role: UserRole.BROKER,
      brokerageId: brokerageA.id,
    },
  });

  await prisma.user.upsert({
    where: { email: 'broker.b@example.test' },
    update: {
      fullName: 'Broker B',
      role: UserRole.BROKER,
      brokerageId: brokerageB.id,
    },
    create: {
      email: 'broker.b@example.test',
      passwordHash,
      fullName: 'Broker B',
      role: UserRole.BROKER,
      brokerageId: brokerageB.id,
    },
  });

  // 3. Seed Employer Groups & Policies from data/policies.csv
  const policyRows = readCsv<PolicyCsvRow>(path.join(dataDir, 'policies.csv'));
  const groupBrokerageMap: Record<string, string | null> = {
    GA: brokerageA.id,
    GB: brokerageB.id,
  };

  for (const row of policyRows) {
    await prisma.employerGroup.upsert({
      where: { id: row.group_id },
      update: {
        name: row.group_name,
        brokerageId: groupBrokerageMap[row.group_id] ?? null,
      },
      create: {
        id: row.group_id,
        name: row.group_name,
        brokerageId: groupBrokerageMap[row.group_id] ?? null,
      },
    });

    await prisma.policy.upsert({
      where: {
        groupId_policyStart: {
          groupId: row.group_id,
          policyStart: new Date(`${row.policy_start}T00:00:00.000Z`),
        },
      },
      update: {
        policyEnd: new Date(`${row.policy_end}T00:00:00.000Z`),
        specificDeductible: row.specific_deductible,
      },
      create: {
        groupId: row.group_id,
        policyStart: new Date(`${row.policy_start}T00:00:00.000Z`),
        policyEnd: new Date(`${row.policy_end}T00:00:00.000Z`),
        specificDeductible: row.specific_deductible,
      },
    });
  }

  // 4. Seed Members from data/members.csv
  const memberRows = readCsv<MemberCsvRow>(path.join(dataDir, 'members.csv'));
  for (const row of memberRows) {
    await prisma.member.upsert({
      where: {
        groupId_memberCode: {
          groupId: row.group_id,
          memberCode: row.member_id,
        },
      },
      update: {
        firstName: row.first_name,
        lastName: row.last_name,
        dateOfBirth: new Date(`${row.date_of_birth}T00:00:00.000Z`),
        relationship: row.relationship,
      },
      create: {
        groupId: row.group_id,
        memberCode: row.member_id,
        firstName: row.first_name,
        lastName: row.last_name,
        dateOfBirth: new Date(`${row.date_of_birth}T00:00:00.000Z`),
        relationship: row.relationship,
      },
    });
  }

  // 5. Seed Laser Deductibles from data/lasers.csv
  const laserRows = readCsv<LaserCsvRow>(path.join(dataDir, 'lasers.csv'));
  for (const row of laserRows) {
    const member = await prisma.member.findUnique({
      where: {
        groupId_memberCode: {
          groupId: row.group_id,
          memberCode: row.member_id,
        },
      },
    });
    const policy = await prisma.policy.findUnique({
      where: {
        groupId_policyStart: {
          groupId: row.group_id,
          policyStart: new Date(`${row.policy_start}T00:00:00.000Z`),
        },
      },
    });

    if (member && policy) {
      await prisma.laserDeductible.upsert({
        where: {
          memberId_policyId: {
            memberId: member.id,
            policyId: policy.id,
          },
        },
        update: {
          specificDeductible: row.specific_deductible,
        },
        create: {
          groupId: row.group_id,
          memberId: member.id,
          policyId: policy.id,
          specificDeductible: row.specific_deductible,
        },
      });
    }
  }

  console.log(
    `Seeded brokerages, 3 users, ${policyRows.length} policies, ${memberRows.length} members, and ${laserRows.length} lasers.`,
  );
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

