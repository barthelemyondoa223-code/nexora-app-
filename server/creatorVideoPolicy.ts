// Until paid plans are verified by a real billing provider, only admins may
// manually feature videos. Historical test-plan rows grant no visibility.
export const featuredVideoSql = `(cv.featured AND u.role = 'admin')`;
