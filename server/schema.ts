import { sqliteTable, integer, text } from 'drizzle-orm/sqlite-core'

// Each successful write appends one complete version. The current record and its
// history cannot diverge, even during restore, undo or concurrent requests.
export const revisions = sqliteTable('revisions', {
  version: integer('version').primaryKey(),
  owner: text('owner').notNull(),
  actor: text('actor').notNull(),
  time: integer('time').notNull(),
  action: text('action').notNull(),
  book: text('book').notNull(),
  changes: text('changes').notNull(),
})

// Only a digest of each temporary editor cookie is stored.
export const editGrants = sqliteTable('edit_grants', {
  digest: text('digest').primaryKey(),
  expires: integer('expires').notNull(),
})

// Bound password checks across all clients of this single-owner application.
export const unlockAttempts = sqliteTable('unlock_attempts', {
  id: text('id').primaryKey(),
  time: integer('time').notNull(),
})
