import {
  GeminiGenerativeImageAdapter,
  GeminiGenerativeVideoAdapter,
  OpenAiImageAdapter,
  RunwayVideoAdapter,
} from './generativeAdapters';
import {
  GenerativeProviderError,
  type GenerativeMediaAdapter,
  type GenerativeMediaRequest,
  type GenerativeMediaResult,
  type GenerativeProviderCapabilities,
} from './generativeTypes';

export interface ModelRoutingDecision {
  selectedProvider: string;
  fallbackOrder: string[];
  scores: Record<string, number>;
  reasons: string[];
}

export class GenerativeModelRouter {
  private readonly adapters = new Map<string, GenerativeMediaAdapter>();
  private readonly cooldownUntilMs = new Map<string, number>();

  constructor(adapters?: GenerativeMediaAdapter[]) {
    // Gemini is the default generative provider. Optional adapters are registered only
    // after an administrator enables that provider; no secondary key is required at startup.
    const initial = adapters ?? [
      new GeminiGenerativeImageAdapter(),
      new GeminiGenerativeVideoAdapter(),
    ];
    for (const adapter of initial) {
      this.registerAdapter(adapter);
    }
  }

  registerAdapter(adapter: GenerativeMediaAdapter): void {
    this.adapters.set(adapter.id, adapter);
  }

  /** Register optional integrations only after an explicit user selection. */
  enableProvider(providerId: string): void {
    if (this.adapters.has(providerId)) return;
    if (providerId === 'openai-image') this.registerAdapter(new OpenAiImageAdapter());
    else if (providerId === 'runway-video') this.registerAdapter(new RunwayVideoAdapter());
    else if (providerId === 'gemini-image') this.registerAdapter(new GeminiGenerativeImageAdapter());
    else if (providerId === 'gemini-video') this.registerAdapter(new GeminiGenerativeVideoAdapter());
  }

  listProviders(): Array<GenerativeProviderCapabilities & { configured: boolean; coolingDown: boolean }> {
    const now = Date.now();
    return [...this.adapters.values()].map(a => ({
      ...a.capabilities,
      configured: a.isConfigured(),
      coolingDown: (this.cooldownUntilMs.get(a.id) ?? 0) > now,
    }));
  }

  recordRateLimitCooldown(providerId: string, cooldownMs: number): void {
    this.cooldownUntilMs.set(providerId, Date.now() + Math.max(1000, cooldownMs));
  }

  /**
   * Dynamically ranks eligible configured adapters based on modality, reference conditioning,
   * duration/resolution support, quality tier, cost, latency, cooldown state, and preference.
   */
  route(request: GenerativeMediaRequest): ModelRoutingDecision {
    const now = Date.now();
    const needsRefs = Boolean(request.referenceImages && request.referenceImages.length > 0);
    const needsStartEnd = Boolean(
      request.referenceImages?.some(r => r.role === 'start-frame' || r.role === 'end-frame'),
    );

    const eligible: Array<{ adapter: GenerativeMediaAdapter; score: number; reason: string }> = [];

    for (const adapter of this.adapters.values()) {
      const cap = adapter.capabilities;
      if (!adapter.isConfigured()) continue;
      if (!cap.supportedModalities.includes(request.modality)) continue;
      if (needsRefs && !cap.supportsReferenceImages) continue;
      if (needsStartEnd && !cap.supportsStartEndFrames) continue;
      if (request.durationSec && cap.maxDurationSec && request.durationSec > cap.maxDurationSec) continue;
      if (request.resolution && !cap.supportedResolutions.includes(request.resolution)) continue;

      let score = cap.qualityScore;
      const reasonParts: string[] = [`baseQuality=${cap.qualityScore}`];

      if (request.preferredProvider && adapter.id === request.preferredProvider) {
        score += 40;
        reasonParts.push('userPreferred(+40)');
      }

      if (request.qualityTier === 'draft') {
        score -= cap.estimatedCostUsd * 40;
        score -= cap.estimatedLatencyMs / 2000;
        reasonParts.push('draftCostLatencyWeighted');
      } else if (request.qualityTier === 'master' || request.qualityTier === 'high') {
        score += cap.qualityScore * 0.25;
        reasonParts.push('highQualityWeighted');
      }

      const cooldownUntil = this.cooldownUntilMs.get(adapter.id) ?? 0;
      if (cooldownUntil > now) {
        score -= 80;
        reasonParts.push('rateLimitCooldown(-80)');
      }

      eligible.push({ adapter, score, reason: `${adapter.id}: ${reasonParts.join(', ')}` });
    }

    if (eligible.length === 0) {
      throw new GenerativeProviderError({
        code: 'GENERATIVE_PROVIDER_UNAVAILABLE',
        provider: request.preferredProvider ?? 'router',
        message: `No configured generative provider satisfies modality="${request.modality}" (refs=${needsRefs}, duration=${request.durationSec ?? 'any'}).`,
      });
    }

    eligible.sort((a, b) => b.score - a.score);
    const scores: Record<string, number> = {};
    for (const item of eligible) scores[item.adapter.id] = Number(item.score.toFixed(2));

    return {
      selectedProvider: eligible[0].adapter.id,
      fallbackOrder: eligible.map(e => e.adapter.id),
      scores,
      reasons: eligible.map(e => e.reason),
    };
  }

  /**
   * Executes generation through the highest-ranked adapter with automatic failover to the next
   * eligible adapter when a provider returns a retryable rate-limit or upstream failure.
   */
  async generateWithFailover(
    request: GenerativeMediaRequest,
  ): Promise<{ result: GenerativeMediaResult; decision: ModelRoutingDecision; attemptedProviders: string[] }> {
    const decision = this.route(request);
    const attemptedProviders: string[] = [];
    let lastError: unknown;

    for (const providerId of decision.fallbackOrder) {
      const adapter = this.adapters.get(providerId);
      if (!adapter) continue;
      attemptedProviders.push(providerId);
      try {
        const result = await adapter.generate(request);
        return { result, decision, attemptedProviders };
      } catch (err) {
        lastError = err;
        if (err instanceof GenerativeProviderError) {
          if (err.code === 'GENERATIVE_CANCELLED' || err.code === 'GENERATIVE_INVALID_INPUT') {
            throw err;
          }
          if (err.code === 'GENERATIVE_RATE_LIMITED') {
            this.recordRateLimitCooldown(providerId, err.retryAfterMs ?? 30_000);
          }
          if (!err.retryable && decision.fallbackOrder.length === 1) {
            throw err;
          }
        }
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new GenerativeProviderError({
          code: 'GENERATIVE_UPSTREAM_ERROR',
          provider: decision.selectedProvider,
          message: 'All routed generative providers failed.',
        });
  }
}
