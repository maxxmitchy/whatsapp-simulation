export function apiUrl(
  path: string,
  baseUrl = import.meta.env?.VITE_API_BASE_URL ?? '',
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const normalizedBase = baseUrl.trim().replace(/\/+$/, '');
  return normalizedBase ? `${normalizedBase}${normalizedPath}` : normalizedPath;
}
