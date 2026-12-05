/**
 * VeriFace AI - IndexedDB Cache Database
 * ---------------------------------------
 * Centralized IndexedDB initialization and transaction management.
 *
 * Object stores:
 * 1. users  - Classroom-scoped user metadata.
 * 2. images - Classroom-scoped face image blobs.
 */

const DB_NAME = "veriface-ai-cache";
const DB_VERSION = 1;

const STORES = Object.freeze({
  USERS: "users",
  IMAGES: "images",
});

let databasePromise = null;

/**
 * Check whether IndexedDB is available.
 */
const isIndexedDBAvailable = () => {
  return (
    typeof window !== "undefined" && typeof window.indexedDB !== "undefined"
  );
};

/**
 * Open and initialize the database.
 *
 * Uses a shared promise to prevent multiple simultaneous
 * database initialization requests.
 */
export const getDatabase = () => {
  if (!isIndexedDBAvailable()) {
    return Promise.reject(
      new Error("IndexedDB is not available in this environment."),
    );
  }

  if (databasePromise) {
    return databasePromise;
  }

  databasePromise = new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      // User metadata store.
      if (!db.objectStoreNames.contains(STORES.USERS)) {
        db.createObjectStore(STORES.USERS, {
          keyPath: "classroomId",
        });
      }

      // Face image blob store.
      if (!db.objectStoreNames.contains(STORES.IMAGES)) {
        const imageStore = db.createObjectStore(STORES.IMAGES, {
          keyPath: "key",
        });

        imageStore.createIndex("classroomId", "classroomId", {
          unique: false,
        });

        imageStore.createIndex("userId", "userId", {
          unique: false,
        });

        imageStore.createIndex("classroomUser", ["classroomId", "userId"], {
          unique: true,
        });
      }
    };

    request.onsuccess = () => {
      const db = request.result;

      // Close old connections when another tab upgrades
      // the database version.
      db.onversionchange = () => {
        db.close();
        databasePromise = null;
      };

      resolve(db);
    };

    request.onerror = () => {
      databasePromise = null;

      reject(request.error || new Error("Failed to initialize IndexedDB."));
    };

    request.onblocked = () => {
      console.warn(
        "[VeriFace Cache] Database upgrade is blocked by another open tab.",
      );
    };
  });

  return databasePromise;
};

/**
 * Convert an IndexedDB request into a Promise.
 */
export const requestToPromise = (request) => {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);

    request.onerror = () => {
      reject(request.error || new Error("IndexedDB request failed."));
    };
  });
};

/**
 * Execute a database operation inside a transaction.
 *
 * The operation must enqueue its IndexedDB requests
 * synchronously before its first await.
 *
 * @param {string} storeName
 * @param {"readonly"|"readwrite"} mode
 * @param {(store: IDBObjectStore) => Promise<any>} operation
 */
export const withStore = async (storeName, mode, operation) => {
  const db = await getDatabase();

  return new Promise((resolve, reject) => {
    let transaction;

    try {
      transaction = db.transaction(storeName, mode);
    } catch (error) {
      reject(error);
      return;
    }

    const store = transaction.objectStore(storeName);

    let result;
    let operationError = null;

    // Register completion handlers before issuing requests.
    transaction.oncomplete = () => {
      resolve(result);
    };

    transaction.onerror = () => {
      reject(
        transaction.error ||
          operationError ||
          new Error("IndexedDB transaction failed."),
      );
    };

    transaction.onabort = () => {
      reject(
        transaction.error ||
          operationError ||
          new Error("IndexedDB transaction was aborted."),
      );
    };

    try {
      // operation must enqueue requests immediately.
      const operationResult = operation(store);

      Promise.resolve(operationResult)
        .then((value) => {
          result = value;
        })
        .catch((error) => {
          operationError = error;

          try {
            transaction.abort();
          } catch {
            reject(error);
          }
        });
    } catch (error) {
      operationError = error;

      try {
        transaction.abort();
      } catch {
        reject(error);
      }
    }
  });
};

/**
 * Retrieve a record by its primary key.
 */
export const getRecord = (storeName, key) => {
  return withStore(storeName, "readonly", (store) => {
    return requestToPromise(store.get(key));
  });
};

/**
 * Insert or replace a record.
 */
export const putRecord = (storeName, record) => {
  return withStore(storeName, "readwrite", (store) => {
    return requestToPromise(store.put(record));
  });
};

/**
 * Delete a record by its primary key.
 */
export const deleteRecord = (storeName, key) => {
  return withStore(storeName, "readwrite", (store) => {
    return requestToPromise(store.delete(key));
  });
};

/**
 * Clear an entire object store.
 */
export const clearStore = (storeName) => {
  return withStore(storeName, "readwrite", (store) => {
    return requestToPromise(store.clear());
  });
};

/**
 * Export store names for cache modules.
 */
export { STORES };
