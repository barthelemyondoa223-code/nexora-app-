// Store visibility depends on the seller/admin role, never a test subscription.
export const sellerIsVisibleSql = `(u.role IN ('seller','admin'))`;
