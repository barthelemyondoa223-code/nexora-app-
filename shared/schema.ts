import { pgEnum, pgTable, text, timestamp, varchar, uuid, boolean, uniqueIndex, index } from 'drizzle-orm/pg-core';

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

export const socialPostType = pgEnum('social_post_type', ['text', 'image', 'video']);
export const socialNotificationType = pgEnum('social_notification_type', ['like', 'comment', 'follow', 'message']);

export const socialPosts = pgTable('social_posts', {
  id: uuid('id').defaultRandom().primaryKey(),
  authorId: text('author_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  caption: varchar('caption', { length: 2000 }).notNull(),
  type: socialPostType('type').notNull().default('text'),
  mediaUrl: text('media_url'),
  hashtags: text('hashtags').array().notNull().default([]),
  category: varchar('category', { length: 80 }),
  location: varchar('location', { length: 120 }),
  music: varchar('music', { length: 160 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index('social_posts_created_idx').on(table.createdAt), index('social_posts_author_idx').on(table.authorId)]);

export const socialComments = pgTable('social_comments', {
  id: uuid('id').defaultRandom().primaryKey(),
  postId: uuid('post_id').notNull().references(() => socialPosts.id, { onDelete: 'cascade' }),
  authorId: text('author_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  content: varchar('content', { length: 1000 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index('social_comments_post_idx').on(table.postId, table.createdAt)]);

export const socialPostLikes = pgTable('social_post_likes', {
  postId: uuid('post_id').notNull().references(() => socialPosts.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex('social_post_likes_unique').on(table.postId, table.userId)]);

export const socialPostSaves = pgTable('social_post_saves', {
  postId: uuid('post_id').notNull().references(() => socialPosts.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex('social_post_saves_unique').on(table.postId, table.userId)]);

export const socialFollows = pgTable('social_follows', {
  followerId: text('follower_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  followedId: text('followed_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex('social_follows_unique').on(table.followerId, table.followedId)]);

export const socialConversations = pgTable('social_conversations', {
  id: uuid('id').defaultRandom().primaryKey(),
  participantAId: text('participant_a_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  participantBId: text('participant_b_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('social_conversations_pair_unique').on(table.participantAId, table.participantBId),
  index('social_conversations_a_idx').on(table.participantAId),
  index('social_conversations_b_idx').on(table.participantBId),
]);

export const socialMessages = pgTable('social_messages', {
  id: uuid('id').defaultRandom().primaryKey(),
  conversationId: uuid('conversation_id').notNull().references(() => socialConversations.id, { onDelete: 'cascade' }),
  senderId: text('sender_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  content: varchar('content', { length: 4000 }).notNull(),
  readAt: timestamp('read_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index('social_messages_conversation_idx').on(table.conversationId, table.createdAt)]);

export const socialNotifications = pgTable('social_notifications', {
  id: uuid('id').defaultRandom().primaryKey(),
  recipientId: text('recipient_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  actorId: text('actor_id').references(() => userProfiles.clerkUserId, { onDelete: 'set null' }),
  type: socialNotificationType('type').notNull(),
  postId: uuid('post_id').references(() => socialPosts.id, { onDelete: 'cascade' }),
  commentId: uuid('comment_id').references(() => socialComments.id, { onDelete: 'cascade' }),
  conversationId: uuid('conversation_id').references(() => socialConversations.id, { onDelete: 'cascade' }),
  messageId: uuid('message_id').references(() => socialMessages.id, { onDelete: 'cascade' }),
  read: boolean('read').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index('social_notifications_recipient_idx').on(table.recipientId, table.createdAt)]);

export type UserProfile = typeof userProfiles.$inferSelect;
