import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const desk = sqliteTable("desk", {
  id: integer("id").primaryKey(),
  revision: integer("revision").notNull(),
  payload: text("payload").notNull(),
});
