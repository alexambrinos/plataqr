import { sqliteTable, text, real, integer, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const paymentRequests = sqliteTable('payment_requests', {
  id: text('id').primaryKey(),
  amount: real('amount').notNull(),
  reason: text('reason').notNull(),
  createdBy: text('created_by').notNull(),
  createdAt: text('created_at').notNull(),
  targetCount: integer('target_count'),
  targetTotal: real('target_total'),
  isClosed: integer('is_closed').notNull().default(0),
});

export const paymentResponses = sqliteTable(
  'payment_responses',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    requestId: text('request_id')
      .notNull()
      .references(() => paymentRequests.id, { onDelete: 'cascade' }),
    clientId: text('client_id').notNull(),
    requestee: text('requestee').notNull(),
    status: text('status', { enum: ['accepted', 'declined'] }).notNull(),
    note: text('note'),
    respondedAt: text('responded_at').notNull(),
  },
  (table) => [uniqueIndex('request_client_unique').on(table.requestId, table.clientId)],
);

export const pushSubscriptions = sqliteTable('push_subscriptions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').notNull(),
  endpoint: text('endpoint').notNull(),
  subscriptionJson: text('subscription_json').notNull(),
}, (table) => [
  // Același browser poate primi notificări pentru mai multe nume (util la demo pe un singur laptop)
  uniqueIndex('push_user_endpoint_unique').on(table.username, table.endpoint),
]);

export type PaymentRequestRow = typeof paymentRequests.$inferSelect;
export type PaymentResponseRow = typeof paymentResponses.$inferSelect;
