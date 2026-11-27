import { pgEnum, pgTable, text, timestamp, varchar, uuid, boolean, uniqueIndex, index, integer, primaryKey, check, jsonb } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const userRole = pgEnum('user_role', ['member', 'creator', 'seller', 'admin']);

export const userProfiles = pgTable('user_profiles', {
  clerkUserId: text('clerk_user_id').primaryKey(),
  username: varchar('username', { length: 32 }).unique(),
  displayName: varchar('display_name', { length: 80 }).notNull(),
  bio: varchar('bio', { length: 500 }).notNull().default(''),
  avatarUrl: text('avatar_url'),
  bannerUrl: text('banner_url'),
  creatorCategory: varchar('creator_category', { length: 64 }),
  profileLinks: jsonb('profile_links').$type<Array<{ label: string; url: string }>>().notNull().default(sql`'[]'::jsonb`),
  profileSkills: jsonb('profile_skills').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  countryCode: varchar('country_code', { length: 2 }),
  role: userRole('role').notNull().default('member'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const userPreferences = pgTable('user_preferences', {
  userId: text('user_id').primaryKey().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  likes: boolean('likes').notNull().default(true),
  comments: boolean('comments').notNull().default(true),
  follows: boolean('follows').notNull().default(true),
  messages: boolean('messages').notNull().default(true),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const subscriptionPlan = pgEnum('subscription_plan', ['basic', 'premium', 'pro', 'vip']);
export const subscriptionStatus = pgEnum('subscription_status', ['none', 'trialing', 'active', 'past_due', 'canceled', 'expired']);
export const userSubscriptions = pgTable('user_subscriptions', {
  userId: text('user_id').primaryKey().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  planId: subscriptionPlan('plan_id').notNull().default('basic'),
  status: subscriptionStatus('status').notNull().default('none'),
  interestedPlanId: subscriptionPlan('interested_plan_id'),
  testPlanId: subscriptionPlan('test_plan_id'),
  currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
  cancelAtPeriodEnd: boolean('cancel_at_period_end').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const sandboxWallets = pgTable('sandbox_wallets', {
  userId: text('user_id').primaryKey().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  balanceCents: integer('balance_cents').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [check('sandbox_wallets_nonnegative_balance_check', sql`${table.balanceCents} >= 0`)]);

export const sandboxOrders = pgTable('sandbox_orders', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('user_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  idempotencyKey: uuid('idempotency_key').notNull(),
  totalCents: integer('total_cents').notNull(),
  currency: varchar('currency', { length: 3 }).notNull().default('USD'),
  status: varchar('status', { length: 24 }).notNull().default('sandbox_paid'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  uniqueIndex('sandbox_orders_user_request_unique').on(table.userId, table.idempotencyKey),
  check('sandbox_orders_nonnegative_total_check', sql`${table.totalCents} >= 0`),
]);

export const sandboxOrderLines = pgTable('sandbox_order_lines', {
  id: uuid('id').defaultRandom().primaryKey(),
  orderId: uuid('order_id').notNull().references(() => sandboxOrders.id, { onDelete: 'cascade' }),
  source: varchar('source', { length: 20 }).notNull(),
  productRef: text('product_ref').notNull(),
  variantRef: text('variant_ref'),
  name: text('name').notNull(),
  quantity: integer('quantity').notNull(),
  unitPriceCents: integer('unit_price_cents').notNull(),
  currency: varchar('currency', { length: 3 }).notNull().default('USD'),
  imageUrl: text('image_url'),
}, table => [
  check('sandbox_order_lines_positive_quantity_check', sql`${table.quantity} > 0`),
  check('sandbox_order_lines_nonnegative_price_check', sql`${table.unitPriceCents} >= 0`),
]);

export const sandboxWalletLedger = pgTable('sandbox_wallet_ledger', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('user_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  kind: varchar('kind', { length: 24 }).notNull(),
  amountCents: integer('amount_cents').notNull(),
  balanceAfterCents: integer('balance_after_cents').notNull(),
  requestId: uuid('request_id').notNull(),
  referenceId: uuid('reference_id'),
  note: text('note').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  uniqueIndex('sandbox_wallet_ledger_user_kind_request_unique').on(table.userId, table.kind, table.requestId),
  index('sandbox_wallet_ledger_user_created_idx').on(table.userId, table.createdAt),
  check('sandbox_wallet_ledger_nonnegative_balance_check', sql`${table.balanceAfterCents} >= 0`),
]);

export const sandboxSubscriptions = pgTable('sandbox_subscriptions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('user_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  planId: subscriptionPlan('plan_id').notNull(),
  billingCycle: varchar('billing_cycle', { length: 12 }).notNull(),
  priceCents: integer('price_cents').notNull(),
  currency: varchar('currency', { length: 3 }).notNull().default('USD'),
  status: varchar('status', { length: 16 }).notNull().default('active'),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull().defaultNow(),
  endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  index('sandbox_subscriptions_user_status_idx').on(table.userId, table.status, table.endsAt),
  check('sandbox_subscriptions_nonnegative_price_check', sql`${table.priceCents} >= 0`),
  check('sandbox_subscriptions_billing_cycle_check', sql`${table.billingCycle} IN ('monthly','yearly')`),
]);

export const subscriptionTestAudit = pgTable('subscription_test_audit', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('user_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  previousPlan: subscriptionPlan('previous_plan'),
  nextPlan: subscriptionPlan('next_plan').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const sellerStores = pgTable('seller_stores', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerId: text('owner_id').notNull().unique().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  name: varchar('name', { length: 80 }).notNull(),
  description: varchar('description', { length: 1000 }).notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const sellerProducts = pgTable('seller_products', {
  id: uuid('id').defaultRandom().primaryKey(),
  storeId: uuid('store_id').notNull().references(() => sellerStores.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 120 }).notNull(),
  description: varchar('description', { length: 2000 }).notNull().default(''),
  priceCents: integer('price_cents').notNull(),
  stock: integer('stock').notNull().default(0),
  imageUrl: text('image_url'),
  published: boolean('published').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const sellerConnectors = pgTable('seller_connectors', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerId: text('owner_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  provider: varchar('provider', { length: 20 }).notNull(),
  publicConfig: jsonb('public_config').$type<Record<string, string>>().notNull().default(sql`'{}'::jsonb`),
  credentialsCiphertext: text('credentials_ciphertext').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('configured'),
  statusMessage: varchar('status_message', { length: 240 }).notNull().default(''),
  lastTestedAt: timestamp('last_tested_at', { withTimezone: true }),
  lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  uniqueIndex('seller_connectors_owner_provider_unique').on(table.ownerId, table.provider),
  check('seller_connectors_provider_check', sql`${table.provider} IN ('amazon','aliexpress')`),
  check('seller_connectors_status_check', sql`${table.status} IN ('configured','connected','error')`),
]);

export const sellerProductSources = pgTable('seller_product_sources', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerId: text('owner_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  provider: varchar('provider', { length: 20 }).notNull(),
  externalProductId: text('external_product_id').notNull(),
  productId: uuid('product_id').notNull().references(() => sellerProducts.id, { onDelete: 'cascade' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  uniqueIndex('seller_product_sources_external_unique').on(table.ownerId, table.provider, table.externalProductId),
  uniqueIndex('seller_product_sources_product_unique').on(table.productId),
  check('seller_product_sources_provider_check', sql`${table.provider} IN ('amazon','aliexpress')`),
]);

export const socialPostType = pgEnum('social_post_type', ['text', 'image', 'video']);
export const socialPostStatus = pgEnum('social_post_status', ['published', 'draft']);
export const socialPostVisibility = pgEnum('social_post_visibility', ['public', 'followers', 'private', 'subscribers']);
export const socialNotificationType = pgEnum('social_notification_type', ['like', 'comment', 'follow', 'message']);
export const aiMissionStatus = pgEnum('ai_mission_status', ['queued', 'running', 'review', 'done', 'blocked']);
export const aiMissionPriority = pgEnum('ai_mission_priority', ['low', 'medium', 'high']);
export const aiMissionLogKind = pgEnum('ai_mission_log_kind', ['info', 'success', 'warning', 'error']);
export const aiApprovalRisk = pgEnum('ai_approval_risk', ['low', 'medium', 'high']);
export const aiApprovalStatus = pgEnum('ai_approval_status', ['pending', 'approved', 'rejected']);
export const aiAgentStatus = pgEnum('ai_agent_status', ['active', 'paused']);
export const aiUsageFeature = pgEnum('ai_usage_feature', ['chat', 'mission']);

export const socialPosts = pgTable('social_posts', {
  id: uuid('id').defaultRandom().primaryKey(),
  authorId: text('author_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  caption: varchar('caption', { length: 2000 }).notNull(),
  type: socialPostType('type').notNull().default('text'),
  mediaUrl: text('media_url'),
  isReel: boolean('is_reel').notNull().default(false),
  hashtags: text('hashtags').array().notNull().default([]),
  category: varchar('category', { length: 80 }),
  location: varchar('location', { length: 120 }),
  music: varchar('music', { length: 160 }),
  status: socialPostStatus('status').notNull().default('published'),
  visibility: socialPostVisibility('visibility').notNull().default('public'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('social_posts_created_idx').on(table.createdAt),
  index('social_posts_author_idx').on(table.authorId),
  check('social_posts_reel_video_check', sql`NOT ${table.isReel} OR ${table.type} = 'video'`),
]);

export const demoVideoSeeds = pgTable('demo_video_seeds', {
  seedKey: varchar('seed_key', { length: 80 }).primaryKey(),
  postId: uuid('post_id').notNull().references(() => socialPosts.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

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

export const socialPostReposts = pgTable('social_post_reposts', {
  postId: uuid('post_id').notNull().references(() => socialPosts.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex('social_post_reposts_unique').on(table.postId, table.userId)]);

export const socialPostViews = pgTable('social_post_views', {
  postId: uuid('post_id').notNull().references(() => socialPosts.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex('social_post_views_unique').on(table.postId, table.userId)]);

export const socialProfileHighlights = pgTable('social_profile_highlights', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerId: text('owner_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  postId: uuid('post_id').references(() => socialPosts.id, { onDelete: 'cascade' }),
  mediaUrl: text('media_url'),
  mediaType: varchar('media_type', { length: 5 }),
  title: varchar('title', { length: 32 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  uniqueIndex('social_profile_highlights_post_unique').on(table.ownerId, table.postId),
  index('social_profile_highlights_owner_idx').on(table.ownerId, table.createdAt),
  check('highlight_source_check', sql`(${table.postId} IS NOT NULL AND ${table.mediaUrl} IS NULL AND ${table.mediaType} IS NULL) OR (${table.postId} IS NULL AND ${table.mediaUrl} IS NOT NULL AND ${table.mediaType} IS NOT NULL AND ${table.mediaType} IN ('image','video'))`),
]);

export const socialProfilePins = pgTable('social_profile_pins', {
  ownerId: text('owner_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  postId: uuid('post_id').notNull().references(() => socialPosts.id, { onDelete: 'cascade' }),
  position: integer('position').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  uniqueIndex('social_profile_pins_post_unique').on(table.ownerId, table.postId),
  uniqueIndex('social_profile_pins_position_unique').on(table.ownerId, table.position),
]);

export const socialFollows = pgTable('social_follows', {
  followerId: text('follower_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  followedId: text('followed_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex('social_follows_unique').on(table.followerId, table.followedId)]);

export const creatorFollowerBaselines = pgTable('creator_follower_baselines', {
  userId: text('user_id').primaryKey().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  followerCount: integer('follower_count').notNull().default(0),
  capturedAt: timestamp('captured_at', { withTimezone: true }).notNull().defaultNow(),
});

export const creatorFollowerEvents = pgTable('creator_follower_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  creatorId: text('creator_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  followerId: text('follower_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  eventType: varchar('event_type', { length: 8 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('creator_follower_events_creator_time_idx').on(table.creatorId, table.createdAt),
  check('creator_follower_events_type_check', sql`${table.eventType} IN ('follow', 'unfollow')`),
]);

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

export const creatorVideos = pgTable('creator_videos', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerId: text('owner_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  title: varchar('title', { length: 160 }).notNull(),
  caption: varchar('caption', { length: 2000 }).notNull(),
  mediaUrl: text('media_url').notNull(),
  posterUrl: text('poster_url'),
  featured: boolean('featured').notNull().default(false),
  isReel: boolean('is_reel').notNull().default(false),
  postId: uuid('post_id').unique().references(() => socialPosts.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index('creator_videos_owner_idx').on(table.ownerId)]);

export const mediaUploads = pgTable('media_uploads', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerId: text('owner_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  filename: varchar('filename', { length: 80 }).notNull().unique(),
  mimeType: varchar('mime_type', { length: 80 }).notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index('media_uploads_owner_idx').on(table.ownerId)]);

export const creatorVideoProducts = pgTable('creator_video_products', {
  videoId: uuid('video_id').primaryKey().references(() => creatorVideos.id, { onDelete: 'cascade' }),
  source: varchar('source', { length: 20 }).notNull(),
  productRef: text('product_ref').notNull(),
  name: text('name').notNull(),
  priceCents: integer('price_cents').notNull(),
  currency: varchar('currency', { length: 3 }).notNull(),
  imageUrl: text('image_url'),
  shopName: text('shop_name').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const socialPostShares = pgTable('social_post_shares', {
  postId: uuid('post_id').notNull().references(() => socialPosts.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [primaryKey({ columns: [table.postId, table.userId] })]);

export const aiMissions = pgTable('ai_missions', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerId: text('owner_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  agentId: varchar('agent_id', { length: 40 }).notNull(),
  title: varchar('title', { length: 160 }).notNull(),
  description: text('description').notNull(),
  priority: aiMissionPriority('priority').notNull().default('medium'),
  status: aiMissionStatus('status').notNull().default('queued'),
  executionMode: varchar('execution_mode', { length: 20 }).notNull().default('xai'),
  creatorVideoId: uuid('creator_video_id').references(() => creatorVideos.id, { onDelete: 'set null' }),
  result: text('result'),
  errorMessage: varchar('error_message', { length: 1000 }),
  toolsUsed: text('tools_used').array().notNull().default([]),
  promptTokens: integer('prompt_tokens').notNull().default(0),
  completionTokens: integer('completion_tokens').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  startedAt: timestamp('started_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('ai_missions_owner_created_idx').on(table.ownerId, table.createdAt),
  index('ai_missions_status_created_idx').on(table.status, table.createdAt),
]);

export const aiMissionLogs = pgTable('ai_mission_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerId: text('owner_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  missionId: uuid('mission_id').references(() => aiMissions.id, { onDelete: 'cascade' }),
  agentId: varchar('agent_id', { length: 40 }).notNull(),
  kind: aiMissionLogKind('kind').notNull().default('info'),
  action: varchar('action', { length: 1000 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index('ai_mission_logs_owner_created_idx').on(table.ownerId, table.createdAt)]);

export const aiApprovals = pgTable('ai_approvals', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerId: text('owner_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  missionId: uuid('mission_id').notNull().references(() => aiMissions.id, { onDelete: 'cascade' }),
  action: varchar('action', { length: 200 }).notNull(),
  detail: text('detail').notNull(),
  risk: aiApprovalRisk('risk').notNull().default('high'),
  status: aiApprovalStatus('status').notNull().default('pending'),
  requestedAt: timestamp('requested_at', { withTimezone: true }).notNull().defaultNow(),
  reviewedBy: text('reviewed_by').references(() => userProfiles.clerkUserId, { onDelete: 'set null' }),
  decidedAt: timestamp('decided_at', { withTimezone: true }),
}, (table) => [
  uniqueIndex('ai_approvals_mission_unique').on(table.missionId),
  index('ai_approvals_owner_status_idx').on(table.ownerId, table.status, table.requestedAt),
]);

export const aiAgentSettings = pgTable('ai_agent_settings', {
  ownerId: text('owner_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  agentId: varchar('agent_id', { length: 40 }).notNull(),
  status: aiAgentStatus('status').notNull().default('active'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.ownerId, table.agentId] })]);

export const aiUsage = pgTable('ai_usage', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerId: text('owner_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  feature: aiUsageFeature('feature').notNull(),
  modelId: varchar('model_id', { length: 120 }).notNull(),
  promptTokens: integer('prompt_tokens').notNull().default(0),
  completionTokens: integer('completion_tokens').notNull().default(0),
  totalTokens: integer('total_tokens').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index('ai_usage_owner_created_idx').on(table.ownerId, table.createdAt)]);

export const aiVideoScripts = pgTable('ai_video_scripts', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('user_id').notNull().references(() => userProfiles.clerkUserId, { onDelete: 'cascade' }),
  topic: varchar('topic', { length: 500 }).notNull(),
  platform: varchar('platform', { length: 16 }).notNull(),
  duration: varchar('duration', { length: 8 }).notNull(),
  tone: varchar('tone', { length: 20 }).notNull(),
  hook: varchar('hook', { length: 600 }).notNull(),
  scenes: jsonb('scenes').$type<Array<{ scene: number; timing: string; dialogue: string; screenAction: string }>>().notNull(),
  visualPrompt: text('visual_prompt').notNull(),
  hashtags: text('hashtags').array().notNull().default(sql`'{}'::text[]`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('ai_video_scripts_user_created_idx').on(table.userId, table.createdAt),
  check('ai_video_scripts_platform_check', sql`${table.platform} IN ('tiktok','youtube','instagram')`),
  check('ai_video_scripts_duration_check', sql`${table.duration} IN ('15s','30s','60s')`),
  check('ai_video_scripts_tone_check', sql`${table.tone} IN ('educational','humorous','inspiring')`),
]);

export type UserProfile = typeof userProfiles.$inferSelect;
