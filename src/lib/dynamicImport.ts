import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

const MODULE_RELOAD_TS_KEY = 'conversation-studio:preload-reload-ts';
const RELOAD_COOLDOWN_MS = 15_000;

export function isDynamicImportError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : typeof error === 'string'
        ? error
        : '';
  return /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|loading chunk [\w-]+ failed|chunkloaderror/i.test(
    message,
  );
}

export function triggerGuardedModuleReload(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const last = Number(window.sessionStorage.getItem(MODULE_RELOAD_TS_KEY) ?? '0');
    if (Number.isFinite(last) && Date.now() - last < RELOAD_COOLDOWN_MS) {
      return false;
    }
    window.sessionStorage.setItem(MODULE_RELOAD_TS_KEY, String(Date.now()));
  } catch {
    // Proceed with reload if sessionStorage is unavailable.
  }
  window.location.reload();
  return true;
}

export async function retryDynamicImport<T>(
  importer: () => Promise<T>,
  options: { retries?: number; baseDelayMs?: number; reloadOnFailure?: boolean } = {},
): Promise<T> {
  const retries = options.retries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 350;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await importer();
    } catch (error) {
      lastError = error;
      if (!isDynamicImportError(error) || attempt === retries) {
        break;
      }
      const delay = baseDelayMs * (attempt + 1);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  if (options.reloadOnFailure !== false && isDynamicImportError(lastError)) {
    triggerGuardedModuleReload();
  }
  throw lastError;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
): LazyExoticComponent<T> {
  return lazy(() => retryDynamicImport(importer));
}
