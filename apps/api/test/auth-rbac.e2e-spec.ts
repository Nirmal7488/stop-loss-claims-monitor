import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Authentication & RBAC (e2e)', () => {
  let app: INestApplication;
  let brokerPasswordHash: string;
  let analystPasswordHash: string;

  const mockUsers = {
    'analyst@example.test': {
      id: 'user-analyst',
      email: 'analyst@example.test',
      fullName: 'Stop-Loss Analyst',
      role: UserRole.ANALYST,
      brokerageId: null,
    },
    'broker.a@example.test': {
      id: 'user-broker-a',
      email: 'broker.a@example.test',
      fullName: 'Broker A',
      role: UserRole.BROKER,
      brokerageId: 'brok-a',
    },
  };

  const mockPrisma = {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    user: {
      findUnique: jest.fn(({ where }: { where: { id?: string; email?: string } }) => {
        if (where.email === 'analyst@example.test') {
          return { ...mockUsers['analyst@example.test'], passwordHash: analystPasswordHash };
        }
        if (where.email === 'broker.a@example.test') {
          return { ...mockUsers['broker.a@example.test'], passwordHash: brokerPasswordHash };
        }
        if (where.id === 'user-analyst') return mockUsers['analyst@example.test'];
        if (where.id === 'user-broker-a') return mockUsers['broker.a@example.test'];
        return null;
      }),
    },
    employerGroup: {
      findMany: jest.fn(({ where }: { where?: { brokerageId?: string } }) => {
        if (where?.brokerageId === 'brok-a') {
          return [{ id: 'GA', name: 'Group A', brokerageId: 'brok-a', policies: [] }];
        }
        return [
          { id: 'GA', name: 'Group A', brokerageId: 'brok-a', policies: [] },
          { id: 'GB', name: 'Group B', brokerageId: 'brok-b', policies: [] },
        ];
      }),
      findUnique: jest.fn(({ where }: { where: { id: string } }) => {
        if (where.id === 'GA') return { id: 'GA', name: 'Group A', brokerageId: 'brok-a', policies: [] };
        if (where.id === 'GB') return { id: 'GB', name: 'Group B', brokerageId: 'brok-b', policies: [] };
        return null;
      }),
    },
  };

  beforeAll(async () => {
    analystPasswordHash = await bcrypt.hash('DevPassword123!', 10);
    brokerPasswordHash = await bcrypt.hash('DevPassword123!', 10);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects unauthenticated requests to /api/auth/me', async () => {
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);
  });

  it('allows broker A to log in via HTTP-only cookie and enforces Group B isolation', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'broker.a@example.test', password: 'DevPassword123!' })
      .expect(200);

    expect(loginRes.body.user.role).toBe(UserRole.BROKER);
    const cookies = loginRes.headers['set-cookie'];
    expect(cookies).toBeDefined();

    await request(app.getHttpServer())
      .get('/api/groups/GA')
      .set('Cookie', cookies)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/groups/GB')
      .set('Cookie', cookies)
      .expect(403);
  });

  it('blocks brokers from analyst-only upload and alert acknowledgement routes', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'broker.a@example.test', password: 'DevPassword123!' })
      .expect(200);

    const cookies = loginRes.headers['set-cookie'];

    await request(app.getHttpServer())
      .post('/api/claims/upload')
      .set('Cookie', cookies)
      .expect(403);

    await request(app.getHttpServer())
      .patch('/api/alerts/alert-1/acknowledge')
      .set('Cookie', cookies)
      .send({ note: 'Should be blocked' })
      .expect(403);
  });
});
