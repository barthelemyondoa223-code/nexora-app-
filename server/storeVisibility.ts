import { internalTestEnabled } from './entitlements.js';

// The fixed aliases refer to seller owner u and subscription sub. Internal
// subscription grants are ignored in production, just like other entitlements.
export const sellerIsVisibleSql = `(u.role IN ('seller','admin') OR (${internalTestEnabled ? 'true' : 'false'} AND sub.test_plan_id IN ('premium','pro')))`;
