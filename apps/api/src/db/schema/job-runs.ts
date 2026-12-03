import { index, json, mysqlEnum, mysqlTable, primaryKey, varchar } from 'drizzle-orm/mysql-core';
import { datetime3, ulid } from './columns.js';

export const jobRuns = mysqlTable(
  'job_runs',
  {
    id: ulid('id').notNull(),
    job: varchar('job', { length: 40 }).notNull(),
    startedAt: datetime3('started_at').notNull(),
    finishedAt: datetime3('finished_at'),
    status: mysqlEnum('status', ['running', 'ok', 'failed']).notNull(),
    details: json('details'),
    error: varchar('error', { length: 500 }),
  },
  (t) => [primaryKey({ columns: [t.id] }), index('ix_job_runs').on(t.job, t.startedAt)],
);
