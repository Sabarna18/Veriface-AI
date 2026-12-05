/**
 * VeriFace AI - User Metadata Cache
 * ----------------------------------
 * Stores classroom-scoped user metadata in IndexedDB.
 *
 * Default expiration: 15 minutes.
 */

import {
  getRecord,
  putRecord,
  deleteRecord,
  clearStore,
  STORES,
} from "./database";

const DEFAULT_TTL = 15 * 60 * 1000;
const CACHE_SCHEMA_VERSION = 1;

/**
 * Normalize classroom identifiers.
 */
const normalizeClassroomId = (classroomId) => {
  if (classroomId === undefined || classroomId === null) {
    throw new Error("Classroom ID is required.");
  }

  const normalized = String(classroomId).trim();

  if (!normalized) {
    throw new Error("Invalid classroom ID.");
  }

  return normalized;
};

/**
 * Check whether a cache record is expired.
 */
const isExpired = (record) => {
  return (
    !record ||
    typeof record.expiresAt !== "number" ||
    Date.now() >= record.expiresAt
  );
};

/**
 * Retrieve cached users for a classroom.
 *
 * Returns:
 * - User array if cache exists and is valid.
 * - null if cache is missing or expired.
 */
export const getCachedUsers = async (classroomId) => {
  const id = normalizeClassroomId(classroomId);

  const record = await getRecord(STORES.USERS, id);

  if (!record) {
    return null;
  }

  if (
    record.schemaVersion !== CACHE_SCHEMA_VERSION ||
    isExpired(record) ||
    !Array.isArray(record.users)
  ) {
    await deleteRecord(STORES.USERS, id);
    return null;
  }

  return record.users;
};

/**
 * Store user metadata for a classroom.
 *
 * @param {string|number} classroomId
 * @param {Array} users
 * @param {number} ttl Cache duration in milliseconds.
 */
export const setCachedUsers = async (classroomId, users, ttl = DEFAULT_TTL) => {
  const id = normalizeClassroomId(classroomId);

  if (!Array.isArray(users)) {
    throw new TypeError("Users must be provided as an array.");
  }

  if (!Number.isFinite(ttl) || ttl <= 0) {
    throw new RangeError("Cache TTL must be a positive number.");
  }

  const now = Date.now();

  const record = {
    classroomId: id,
    users,
    cachedAt: now,
    expiresAt: now + ttl,
    schemaVersion: CACHE_SCHEMA_VERSION,
  };

  await putRecord(STORES.USERS, record);

  return record;
};

/**
 * Invalidate the entire user cache for a classroom.
 */
export const invalidateUserCache = async (classroomId) => {
  const id = normalizeClassroomId(classroomId);

  await deleteRecord(STORES.USERS, id);
};

/**
 * Remove specific users from cached classroom metadata.
 *
 * Useful after deleting one or multiple users.
 */
export const removeCachedUsers = async (classroomId, userIds = []) => {
  const id = normalizeClassroomId(classroomId);

  if (!Array.isArray(userIds)) {
    throw new TypeError("User IDs must be provided as an array.");
  }

  const cachedUsers = await getCachedUsers(id);

  if (!cachedUsers) {
    return false;
  }

  const deletedIds = new Set(userIds.map(String));

  const updatedUsers = cachedUsers.filter(
    (user) => !deletedIds.has(String(user.user_id)),
  );

  await setCachedUsers(id, updatedUsers);

  return true;
};

/**
 * Add or update one user in the classroom cache.
 *
 * Useful after successful registration or user updates.
 */
export const upsertCachedUser = async (classroomId, user) => {
  const id = normalizeClassroomId(classroomId);

  if (!user || !user.user_id) {
    throw new Error("A valid user object is required.");
  }

  const cachedUsers = (await getCachedUsers(id)) ?? [];

  const userId = String(user.user_id);

  const existingIndex = cachedUsers.findIndex(
    (item) => String(item.user_id) === userId,
  );

  const updatedUsers = [...cachedUsers];

  if (existingIndex >= 0) {
    updatedUsers[existingIndex] = {
      ...updatedUsers[existingIndex],
      ...user,
    };
  } else {
    updatedUsers.push(user);
  }

  await setCachedUsers(id, updatedUsers);

  return updatedUsers;
};

/**
 * Clear user metadata for all classrooms.
 */
export const clearAllUserCache = async () => {
  await clearStore(STORES.USERS);
};
