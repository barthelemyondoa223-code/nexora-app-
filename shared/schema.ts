import { pgEnum, pgTable, text, timestamp, varchar } from 'drizzle-orm/pg-core';

export const userRole = pgEnum('user_role', ['member', 'creator', 'seller', 'admin']);

export const userProfiles = pgTable('user_profiles', {
  clerkUserId: text('clerk_user_id').primaryKey(),
  username: varchar('username', { length: 32 }).unique(),
  displayName: varchar('display_name', { length: 80 }).notNull(),
  bio: varchar('bio', { length: 500 }).notNull().default(''),
  avatarUrl: text('avatar_url'),
  countryCode: varchar('country_code', { length: 2 }),
  role: userRole('role').notNull().default('member'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type UserProfile = typeof userProfiles.$inferSelect;
