/**
 * VeriFace AI - Classroom Users Hook
 * ----------------------------------
 * Centralized classroom-scoped user retrieval.
 *
 * Features:
 * - IndexedDB cache-first retrieval.
 * - Automatic cache population.
 * - Manual force refresh.
 * - Concurrent request deduplication.
 * - Classroom switching protection.
 * - Safe fallback when IndexedDB is unavailable.
 * - Separate loading and refreshing states.
 */

import { useCallback, useEffect, useRef, useState } from "react";

import { fetchUsers } from "../api";

import { getCachedUsers, setCachedUsers } from "../utils/cache/userCache";


/**
 * Deduplicate simultaneous API requests.
 *
 * Prevents duplicate requests caused by:
 * - React StrictMode effect execution.
 * - Multiple components requesting the same classroom.
 */


const pendingRequests = new Map();

/**
 * Fetch users from the backend.
 */
const fetchClassroomUsers = async (classroomId) => {
  const key = String(classroomId);

  if (pendingRequests.has(key)) {
    return pendingRequests.get(key);
  }

  const request = (async () => {
    try {
      const response = await fetchUsers(classroomId);

      if (!Array.isArray(response?.users)) {
        throw new Error(
          "Invalid response received while fetching classroom users.",
        );
      }

      return response.users;
    } finally {
      pendingRequests.delete(key);
    }
  })();

  pendingRequests.set(key, request);

  return request;
};

/**
 * Normalize classroom identifiers.
 */
const normalizeClassroomId = (classroomId) => {
  if (
    classroomId === undefined ||
    classroomId === null ||
    String(classroomId).trim() === ""
  ) {
    return null;
  }

  return String(classroomId).trim();
};

/**
 * useClassroomUsers
 *
 * @param {string|number} classroomId
 *
 * @returns {{
 *   users: Array,
 *   loading: boolean,
 *   refreshing: boolean,
 *   error: Error|null,
 *   refresh: Function
 * }}
 */
const useClassroomUsers = (classroomId) => {
  const normalizedClassroomId = normalizeClassroomId(classroomId);

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Identifies the latest active loading operation.
  const requestIdRef = useRef(0);

  /**
   * Check whether an operation is still valid.
   *
   * Prevents responses from previous classrooms or
   * outdated requests from modifying current state.
   */
  const isCurrentRequest = (requestId) => {
    return requestIdRef.current === requestId;
  };

  /**
   * Load classroom users.
   *
   * Default:
   * - Return valid cached users.
   * - Fetch from API only when cache is unavailable.
   *
   * force: true:
   * - Bypass cache.
   * - Fetch fresh users from the backend.
   * - Replace cached metadata.
   */
  const loadUsers = useCallback(
    async ({ force = false } = {}) => {
      if (!normalizedClassroomId) {
        setUsers([]);
        setLoading(false);
        setRefreshing(false);
        setError(null);

        return [];
      }

      const requestId = ++requestIdRef.current;

      setError(null);

      /**
       * CACHE-FIRST RETRIEVAL
       */
      if (!force) {
        try {
          const cachedUsers = await getCachedUsers(normalizedClassroomId);

          if (!isCurrentRequest(requestId)) {
            return [];
          }

          if (cachedUsers !== null) {
            setUsers(cachedUsers);
            setLoading(false);
            setRefreshing(false);

            return cachedUsers;
          }
        } catch (cacheError) {
          // IndexedDB failure must not prevent API retrieval.
          console.warn(
            "[VeriFace Cache] Failed to read user cache:",
            cacheError,
          );
        }
      }

      /**
       * API RETRIEVAL
       */
      const hasExistingUsers = users.length > 0;

      if (hasExistingUsers || force) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const freshUsers = await fetchClassroomUsers(normalizedClassroomId);

        if (!isCurrentRequest(requestId)) {
          return freshUsers;
        }

        /**
         * Update React state.
         */
        setUsers(freshUsers);

        /**
         * Persist the API response.
         *
         * Cache failure should not invalidate
         * successfully retrieved API data.
         */
        try {
          await setCachedUsers(normalizedClassroomId, freshUsers);
        } catch (cacheError) {
          console.warn(
            "[VeriFace Cache] Failed to save user cache:",
            cacheError,
          );
        }

        return freshUsers;
      } catch (fetchError) {
        if (!isCurrentRequest(requestId)) {
          return [];
        }

        setError(fetchError);

        throw fetchError;
      } finally {
        if (isCurrentRequest(requestId)) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [normalizedClassroomId, users.length],
  );

  /**
   * Automatically load users when classroom changes.
   */
  useEffect(() => {
    if (!normalizedClassroomId) {
      setUsers([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);

      return;
    }

    // Avoid displaying the previous classroom's records.
    setUsers([]);
    setLoading(true);
    setRefreshing(false);
    setError(null);

    loadUsers().catch((err) => {
      console.error("[VeriFace] Failed to load classroom users:", err);
    });

    return () => {
      // Invalidate pending state updates on cleanup.
      requestIdRef.current += 1;
    };
  }, [normalizedClassroomId, loadUsers]);

  /**
   * Manual refresh.
   *
   * Always bypasses the existing cache.
   */
  const refresh = useCallback(() => {
    return loadUsers({ force: true });
  }, [loadUsers]);

  return {
    users,
    loading,
    refreshing,
    error,
    refresh,
  };
};

export default useClassroomUsers;
