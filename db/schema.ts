import { jsonb, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

export const rentalStorage = pgTable(
  "rental_storage",
  {
    namespace: text().notNull(),
    key: text().notNull(),
    value: jsonb().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.namespace, table.key] })],
);
