import { clerkClient } from '@clerk/express';
import { eq } from 'drizzle-orm';
import { db } from './db.js';
import { userProfiles } from '../shared/schema.js';

export async function syncUserProfile(clerkUserId: string) {
  const clerkUser = await clerkClient.users.getUser(clerkUserId);
  const displayName =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
    clerkUser.username ||
    'Nouveau membre';
  const primaryEmail = clerkUser.primaryEmailAddress;
  const initialAdmins = new Set(
    (process.env.NEXORA_ADMIN_EMAILS || '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
  const verifiedPrimaryEmail =
    primaryEmail?.verification?.status === 'verified'
      ? primaryEmail.emailAddress.toLowerCase()
      : null;
  const shouldBeAdmin = Boolean(verifiedPrimaryEmail && initialAdmins.has(verifiedPrimaryEmail));

  const values = {
    clerkUserId,
    username: clerkUser.username,
    displayName,
    avatarUrl: clerkUser.imageUrl || null,
    ...(shouldBeAdmin ? { role: 'admin' as const } : {}),
  };

  const [profile] = await db
    .insert(userProfiles)
    .values(values)
    .onConflictDoUpdate({
      target: userProfiles.clerkUserId,
      set: {
        avatarUrl: values.avatarUrl,
        updatedAt: new Date(),
      },
    })
    .returning();

  return profile;
}

export async function updateUserProfile(
  clerkUserId: string,
  updates: Partial<Pick<typeof userProfiles.$inferInsert, 'username' | 'displayName' | 'bio' | 'countryCode' | 'bannerUrl' | 'creatorCategory' | 'profileLinks' | 'profileSkills'>>,
) {
  await syncUserProfile(clerkUserId);

  const [profile] = await db
    .update(userProfiles)
    .set({ ...updates, updatedAt: new Date() })
    .where(eq(userProfiles.clerkUserId, clerkUserId))
    .returning();

  return profile;
}
