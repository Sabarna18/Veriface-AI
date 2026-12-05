/**
 * VeriFace AI - Face Image Cache
 * -------------------------------
 * Stores face image blobs in IndexedDB.
 *
 * Default expiration: 24 hours.
 *
 * Images are isolated by classroom ID and user ID.
 */

import {
  getRecord,
  putRecord,
  deleteRecord,
  clearStore,
  withStore,
  requestToPromise,
  STORES,
} from "./database";

const DEFAULT_TTL = 24 * 60 * 60 * 1000;
const CACHE_SCHEMA_VERSION = 1;

/**
 * Normalize identifiers.
 */
const normalizeId = (value, fieldName) => {
  if (value === undefined || value === null) {
    throw new Error(`${fieldName} is required.`);
  }

  const normalized = String(value).trim();

  if (!normalized) {
    throw new Error(`Invalid ${fieldName}.`);
  }

  return normalized;
};

/**
 * Generate a unique image cache key.
 */
const createImageKey = (classroomId, userId) => {
  const classroom = normalizeId(classroomId, "Classroom ID");
  const user = normalizeId(userId, "User ID");

  return `${classroom}:${user}`;
};

/**
 * Check cache expiration.
 */
const isExpired = (record) => {
  return (
    !record ||
    typeof record.expiresAt !== "number" ||
    Date.now() >= record.expiresAt
  );
};

/**
 * Retrieve a cached face image.
 *
 * Returns:
 * - Blob if the image exists and is valid.
 * - null if the image is missing or expired.
 */
export const getCachedImage = async (classroomId, userId) => {
  const key = createImageKey(classroomId, userId);

  const record = await getRecord(STORES.IMAGES, key);

  if (!record) {
    return null;
  }

  if (
    record.schemaVersion !== CACHE_SCHEMA_VERSION ||
    isExpired(record) ||
    !(record.blob instanceof Blob)
  ) {
    await deleteRecord(STORES.IMAGES, key);
    return null;
  }

  return record.blob;
};

/**
 * Store a face image blob.
 *
 * @param {string|number} classroomId
 * @param {string|number} userId
 * @param {Blob} blob
 * @param {number} ttl Cache duration in milliseconds.
 */
export const setCachedImage = async (
  classroomId,
  userId,
  blob,
  ttl = DEFAULT_TTL,
) => {
  const classroom = normalizeId(classroomId, "Classroom ID");
  const user = normalizeId(userId, "User ID");

  const key = createImageKey(classroom, user);

  if (!(blob instanceof Blob)) {
    throw new TypeError("A valid image Blob is required.");
  }

  if (blob.size === 0) {
    throw new Error("Cannot cache an empty image.");
  }

  if (!Number.isFinite(ttl) || ttl <= 0) {
    throw new RangeError("Cache TTL must be a positive number.");
  }

  const now = Date.now();

  const record = {
    key,
    classroomId: classroom,
    userId: user,
    blob,
    mimeType: blob.type || "application/octet-stream",
    size: blob.size,
    cachedAt: now,
    expiresAt: now + ttl,
    schemaVersion: CACHE_SCHEMA_VERSION,
  };

  await putRecord(STORES.IMAGES, record);

  return record;
};

/**
 * Invalidate one user's cached face image.
 */
export const invalidateCachedImage = async (classroomId, userId) => {
  const key = createImageKey(classroomId, userId);

  await deleteRecord(STORES.IMAGES, key);
};

/**
 * Remove all cached face images belonging to a classroom.
 */
export const clearClassroomImages = async (classroomId) => {
  const classroom = normalizeId(classroomId, "Classroom ID");

  return withStore(STORES.IMAGES, "readwrite", (store) => {
    return new Promise((resolve, reject) => {
      const index = store.index("classroomId");
      const request = index.openCursor(IDBKeyRange.only(classroom));

      request.onsuccess = () => {
        const cursor = request.result;

        if (!cursor) {
          resolve(true);
          return;
        }

        cursor.delete();
        cursor.continue();
      };

      request.onerror = () => {
        reject(request.error);
      };
    });
  });
};

/**
 * Remove cached images for multiple users.
 */
export const removeCachedImages = async (classroomId, userIds = []) => {
  const classroom = normalizeId(classroomId, "Classroom ID");

  if (!Array.isArray(userIds)) {
    throw new TypeError("User IDs must be provided as an array.");
  }

  const keys = userIds.map((userId) => createImageKey(classroom, userId));

  if (keys.length === 0) {
    return;
  }

  return withStore(STORES.IMAGES, "readwrite", (store) => {
    const requests = keys.map((key) => store.delete(key));

    return Promise.all(requests.map(requestToPromise));
  });
};

/**
 * Clear every cached face image.
 */
export const clearAllImageCache = async () => {
  await clearStore(STORES.IMAGES);
};
