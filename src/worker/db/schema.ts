import { sql } from 'drizzle-orm'
import { check, index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { DESTINATIONS, REPORT_REASONS } from '../../shared/codes'

const inList = (values: readonly string[]) => sql.raw(values.map(value => `'${value}'`).join(', '))

export const codes = sqliteTable(
  'codes',
  {
    id: text('id').primaryKey(),
    tokenHash: text('token_hash').notNull(),
    destination: text('destination', { enum: DESTINATIONS }).notNull().default('photo'),
    link: text('link'),
    message: text('message'),
    photoKey: text('photo_key'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    deletedAt: integer('deleted_at', { mode: 'timestamp_ms' }),
  },
  table => [
    index('codes_expires_at_idx').on(table.expiresAt),
    check('codes_destination_valid', sql`${table.destination} in (${inList(DESTINATIONS)})`),
  ],
)

// one row per code and day: the site only counts, it never says who opened the page
export const reads = sqliteTable(
  'reads',
  {
    codeId: text('code_id')
      .notNull()
      .references(() => codes.id, { onDelete: 'cascade' }),
    day: text('day').notNull(),
    total: integer('total').notNull().default(0),
    lastAt: integer('last_at', { mode: 'timestamp_ms' }).notNull(),
  },
  table => [primaryKey({ columns: [table.codeId, table.day] })],
)

export const reports = sqliteTable(
  'reports',
  {
    id: text('id').primaryKey(),
    codeId: text('code_id')
      .notNull()
      .references(() => codes.id, { onDelete: 'cascade' }),
    reason: text('reason', { enum: REPORT_REASONS }).notNull(),
    detail: text('detail'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  table => [
    index('reports_code_id_idx').on(table.codeId),
    check('reports_reason_valid', sql`${table.reason} in (${inList(REPORT_REASONS)})`),
  ],
)
