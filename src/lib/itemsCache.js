const DATABASE_NAME = "erp_cache";
const DATABASE_VERSION = 1;
const STORE_NAME = "master_data";
const ITEMS_KEY = "erp_master_items";
const LEGACY_ITEMS_KEY = "erp_master_items";

function openCacheDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error("Unable to open the item cache."));
    request.onblocked = () =>
      reject(new Error("The item cache upgrade is blocked by another tab."));
  });
}

function removeLegacyCache() {
  try {
    localStorage.removeItem(LEGACY_ITEMS_KEY);
  } catch (error) {
    console.warn("Unable to clear the old local item cache:", error);
  }
}

export async function getCachedItems() {
  removeLegacyCache();
  const database = await openCacheDatabase();

  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(ITEMS_KEY);

      request.onsuccess = () => {
        resolve(Array.isArray(request.result) ? request.result : null);
      };
      request.onerror = () =>
        reject(request.error || new Error("Unable to read the item cache."));
      transaction.onabort = () =>
        reject(
          transaction.error || new Error("Reading the item cache was aborted."),
        );
      transaction.oncomplete = () => database.close();
    });
  } catch (error) {
    database.close();
    throw error;
  }
}

export async function setCachedItems(items) {
  const database = await openCacheDatabase();

  try {
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(items, ITEMS_KEY);
      transaction.oncomplete = resolve;
      transaction.onerror = () =>
        reject(
          transaction.error || new Error("Unable to save the item cache."),
        );
      transaction.onabort = () =>
        reject(
          transaction.error || new Error("Saving the item cache was aborted."),
        );
    });
    removeLegacyCache();
  } finally {
    database.close();
  }
}
