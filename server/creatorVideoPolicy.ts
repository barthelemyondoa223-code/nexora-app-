import { internalTestEnabled } from './entitlements.js';

// Fixed aliases shared by the catalogue and social feed. A downgrade removes
// priority immediately, even if an older record still has featured=true.
export const featuredVideoSql = `(cv.featured AND (u.role = 'admin' OR (${internalTestEnabled ? 'true' : 'false'} AND EXISTS (
  SELECT 1 FROM user_subscriptions vs WHERE vs.user_id = cv.owner_id AND vs.test_plan_id = 'pro'
))))`;
