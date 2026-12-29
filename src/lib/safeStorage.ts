const memoryLocalStorage = new Map<string, string>();
const memorySessionStorage = new Map<string, string>();

function resolveBrowserStorage(kind: 'localStorage' | 'sessionStorage'): Storage | null {
  // Prefer the browser window when available, but also support globalThis in
  // non-window runtimes and tests that provide a Storage-compatible shim.
  if (typeof window !== 'undefined') {
    try {
      const storage = window[kind];
      if (storage) return storage;
    } catch {
      // Fall through to the global runtime lookup.
    }
  }
  try {
    const runtime = globalThis as typeof globalThis & {
      localStorage?: Storage;
      sessionStorage?: Storage;
    };
    return runtime[kind] ?? null;
  } catch {
    return null;
  }
}

export function getSafeLocalStorage(): Storage | null {
  return resolveBrowserStorage('localStorage');
}

export function safeGetLocalStorage(key: string): string | null {
  const storage = resolveBrowserStorage('localStorage');
  if (storage) {
    try {
      return storage.getItem(key);
    } catch {
      // Fall through to in-memory fallback for restricted iframes / private contexts.
    }
  }
  return memoryLocalStorage.get(key) ?? null;
}

export function safeSetLocalStorage(key: string, value: string): boolean {
  memoryLocalStorage.set(key, value);
  const storage = resolveBrowserStorage('localStorage');
  if (!storage) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeRemoveLocalStorage(key: string): void {
  memoryLocalStorage.delete(key);
  const storage = resolveBrowserStorage('localStorage');
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore restricted storage contexts.
  }
}

export function safeGetSessionStorage(key: string): string | null {
  const storage = resolveBrowserStorage('sessionStorage');
  if (storage) {
    try {
      return storage.getItem(key);
    } catch {
      // Fall through to in-memory fallback for restricted iframes.
    }
  }
  return memorySessionStorage.get(key) ?? null;
}

export function safeSetSessionStorage(key: string, value: string): boolean {
  memorySessionStorage.set(key, value);
  const storage = resolveBrowserStorage('sessionStorage');
  if (!storage) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeRemoveSessionStorage(key: string): void {
  memorySessionStorage.delete(key);
  const storage = resolveBrowserStorage('sessionStorage');
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore restricted storage contexts.
  }
}
