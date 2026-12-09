export type PublicRuntimeEnvironment = Readonly<Record<string, string | undefined>>;

export type PublicRuntimeConfig = {
  firebaseApiKey: string;
  firebaseProjectId: string;
  chromiumRendererEnabled: boolean;
};

/**
 * Public browser configuration contains capability flags only.
 * Never expose the private renderer URL or shared authentication token.
 */
export function createPublicRuntimeConfig(
  env: PublicRuntimeEnvironment = process.env,
): PublicRuntimeConfig {
  const rendererUrl = env.CHROMIUM_RENDERER_URL?.trim() ?? '';
  const rendererToken = env.CHROMIUM_RENDERER_TOKEN?.trim() ?? '';

  return {
    firebaseApiKey: env.FIREBASE_WEB_API_KEY || env.VITE_FIREBASE_API_KEY || '',
    firebaseProjectId: env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID || '',
    chromiumRendererEnabled: Boolean(rendererUrl && rendererToken),
  };
}
