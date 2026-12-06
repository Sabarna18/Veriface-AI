/**
 * VeriFace AI - Classroom Users Hook
 * ----------------------------------
 * Classroom-scoped user retrieval with IndexedDB caching.
 *
 * Features:
 * - Cache-first retrieval.
 * - Automatic cache population.
 * - Manual force refresh.
 * - Concurrent API request deduplication.
 * - Classroom switching protection.
 * - React Strict Mode compatibility.
 * - Independent loading and refreshing states.
 */

import { useCallback, useEffect, useRef, useState } from "react";

import { fetchUsers } from "../api";

import { getCachedUsers, setCachedUsers } from "../utils/cache/userCache";

/**
 * Deduplicate simultaneous backend requests.
 */
const pendingRequests = new Map();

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
 * Fetch classroom users from the backend.
 *
 * Concurrent requests for the same classroom
 * share the same promise.
 */
const fetchClassroomUsers = (classroomId) => {
  const key = String(classroomId);

  const existingRequest = pendingRequests.get(key);

  if (existingRequest) {
    return existingRequest;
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
      // Only remove this request if it is still the active one.
      if (pendingRequests.get(key) === request) {
        pendingRequests.delete(key);
      }
    }
  })();

  pendingRequests.set(key, request);

  return request;
};

/**
 * Retrieve classroom users.
 *
 * force = false:
 *   Read IndexedDB first.
 *   Fetch backend only on cache miss.
 *
 * force = true:
 *   Bypass IndexedDB.
 *   Fetch backend and update cache.
 */
const retrieveClassroomUsers = async (classroomId, force = false) => {
  if (!classroomId) {
    return [];
  }

  /**
   * CACHE-FIRST RETRIEVAL
   */
  if (!force) {
    try {
      const cachedUsers = await getCachedUsers(classroomId);

      // An empty array is a valid cached result.
      if (Array.isArray(cachedUsers)) {
        return cachedUsers;
      }
    } catch (cacheError) {
      console.warn(
        "[VeriFace Cache] Failed to read classroom users:",
        cacheError,
      );
    }
  }

  /**
   * BACKEND RETRIEVAL
   */
  const freshUsers = await fetchClassroomUsers(classroomId);

  /**
   * CACHE POPULATION
   */
  try {
    await setCachedUsers(classroomId, freshUsers);
  } catch (cacheError) {
    console.warn(
      "[VeriFace Cache] Failed to save classroom users:",
      cacheError,
    );
  }

  return freshUsers;
};

/**
 * useClassroomUsers
 */
const useClassroomUsers = (classroomId) => {
  const normalizedClassroomId = normalizeClassroomId(classroomId);

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  /**
   * Keep the latest users available without
   * making callbacks depend on React state.
   */
  const usersRef = useRef([]);

  /**
   * Identifies the currently valid operation.
   */
  const requestIdRef = useRef(0);

  /**
   * Centralized state update.
   */
  const updateUsers = (nextUsers) => {
    usersRef.current = nextUsers;
    setUsers(nextUsers);
  };

  /**
   * AUTOMATIC INITIAL LOADING
   *
   * This effect depends ONLY on the classroom ID.
   * It cannot be retriggered by users state updates.
   */
  useEffect(() => {
    const requestId = ++requestIdRef.current;

    if (!normalizedClassroomId) {
      updateUsers([]);
      setLoading(false);
      setRefreshing(false);
      setError(null);

      return () => {
        requestIdRef.current += 1;
      };
    }

    // Reset state when switching classrooms.
    updateUsers([]);

    setLoading(true);
    setRefreshing(false);
    setError(null);

    retrieveClassroomUsers(normalizedClassroomId)
      .then((freshUsers) => {
        if (requestIdRef.current !== requestId) {
          return;
        }

        updateUsers(freshUsers);
      })
      .catch((fetchError) => {
        if (requestIdRef.current !== requestId) {
          return;
        }

        setError(fetchError);

        console.error("[VeriFace] Failed to load classroom users:", fetchError);
      })
      .finally(() => {
        if (requestIdRef.current === requestId) {
          setLoading(false);
          setRefreshing(false);
        }
      });

    return () => {
      // Invalidate pending operations on cleanup.
      requestIdRef.current += 1;
    };
  }, [normalizedClassroomId]);

  /**
   * MANUAL FORCE REFRESH
   *
   * Bypasses IndexedDB and retrieves fresh data.
   */
  const refresh = useCallback(async () => {
    if (!normalizedClassroomId) {
      return [];
    }

    const requestId = ++requestIdRef.current;

    setError(null);
    setRefreshing(true);
    setLoading(false);

    try {
      const freshUsers = await retrieveClassroomUsers(
        normalizedClassroomId,
        true,
      );

      if (requestIdRef.current !== requestId) {
        return freshUsers;
      }

      updateUsers(freshUsers);

      return freshUsers;
    } catch (fetchError) {
      if (requestIdRef.current !== requestId) {
        return [];
      }

      setError(fetchError);
      throw fetchError;
    } finally {
      if (requestIdRef.current === requestId) {
        setRefreshing(false);
        setLoading(false);
      }
    }
  }, [normalizedClassroomId]);

  return {
    users,
    loading,
    refreshing,
    error,
    refresh,
  };
};

export default useClassroomUsers;
