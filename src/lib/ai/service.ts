import { z } from 'zod';
import { createHash } from 'crypto';
import type { AiFeatureName, AiProviderId, AiUsageLogEntry } from '@/lib/types/automation';

interface RateLimitBucket {
  timestamps: number[];
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  provider: AiProviderId;
  model: string;
}

const rateLimitStore = new Map<string, RateLimitBucket>();
const responseCache = new Map<string, CacheEntry<unknown>>();

const MAX_REQUESTS_PER_MINUTE = 30;
const RATE_WINDOW_MS = 60_000;
const DEFAULT_CACHE_TTL_MS = 5 * 60_000;

// Approximate INR cost per 1M tokens for student budget transparency
const PROVIDER_RATES_INR_PER_1M: Record<AiProviderId, { input: number; output: number; model: string }> = {
  gemini: { input: 8.5, output: 34, model: process.env.GEMINI_MODEL || 'gemini-2.0-flash' },
  claude: { input: 255, output: 1275, model: process.env.CLAUDE_MODEL || 'claude-3-5-sonnet-latest' },
  openai: { input: 12.75, output: 51, model: process.env.OPENAI_MODEL || 'gpt-4o-mini' },
  deterministic: { input: 0, output: 0, model: 'pennywise-ground-truth-v2' },
};

export interface ProviderCapabilities {
  gemini: boolean;
  claude: boolean;
  openai: boolean;
  deterministic: true;
  configuredProviders: AiProviderId[];
  activePrimary: AiProviderId;
}

export function getProviderCapabilities(): ProviderCapabilities {
  const gemini = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 8);
  const claudeKey = process.env.CLAUDE_API_KEY || process.env.ANTHROPIC_API_KEY;
  const claude = Boolean(claudeKey && claudeKey.trim().length > 8);
  const openai = Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim().length > 8);

  const configuredProviders: AiProviderId[] = [];
  if (gemini) configuredProviders.push('gemini');
  if (claude) configuredProviders.push('claude');
  if (openai) configuredProviders.push('openai');
  configuredProviders.push('deterministic');

  return {
    gemini,
    claude,
    openai,
    deterministic: true,
    configuredProviders,
    activePrimary: configuredProviders[0] || 'deterministic',
  };
}

export function checkRateLimit(userId: string): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const bucket = rateLimitStore.get(userId) || { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < RATE_WINDOW_MS);

  if (bucket.timestamps.length >= MAX_REQUESTS_PER_MINUTE) {
    const oldest = bucket.timestamps[0] || now;
    const retryAfterSeconds = Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000));
    rateLimitStore.set(userId, bucket);
    return { allowed: false, retryAfterSeconds };
  }

  bucket.timestamps.push(now);
  rateLimitStore.set(userId, bucket);
  return { allowed: true, retryAfterSeconds: 0 };
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function calculateCostInr(provider: AiProviderId, inputTokens: number, outputTokens: number): number {
  const rate = PROVIDER_RATES_INR_PER_1M[provider];
  const cost = (inputTokens * rate.input + outputTokens * rate.output) / 1_000_000;
  return Math.round(cost * 10000) / 10000;
}

function makeCacheKey(feature: AiFeatureName, userId: string, prompt: string): string {
  return createHash('sha256').update(`${feature}:${userId}:${prompt}`).digest('hex');
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini(
  prompt: string,
  options: { timeoutMs: number; image?: { mimeType: string; base64: string } }
): Promise<{ text: string; inputTokens: number; outputTokens: number; model: string }> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new Error('GEMINI_API_KEY not configured');

  const model = PROVIDER_RATES_INR_PER_1M.gemini.model;
  const parts: Record<string, unknown>[] = [{ text: prompt }];
  if (options.image) {
    parts.push({
      inline_data: {
        mime_type: options.image.mimeType,
        data: options.image.base64,
      },
    });
  }

  const res = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
      }),
    },
    options.timeoutMs
  );

  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}`);
  }

  const json = await res.json();
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text || typeof text !== 'string') {
    throw new Error('Gemini returned empty response');
  }

  const usageMeta = json?.usageMetadata;
  return {
    text,
    inputTokens: usageMeta?.promptTokenCount || estimateTokens(prompt),
    outputTokens: usageMeta?.candidatesTokenCount || estimateTokens(text),
    model,
  };
}

async function callClaude(
  prompt: string,
  options: { timeoutMs: number; image?: { mimeType: string; base64: string } }
): Promise<{ text: string; inputTokens: number; outputTokens: number; model: string }> {
  const key = (process.env.CLAUDE_API_KEY || process.env.ANTHROPIC_API_KEY)?.trim();
  if (!key) throw new Error('CLAUDE_API_KEY not configured');

  const model = PROVIDER_RATES_INR_PER_1M.claude.model;
  const content: Record<string, unknown>[] = [{ type: 'text', text: prompt }];
  if (options.image && options.image.mimeType.startsWith('image/')) {
    content.push({
      type: 'image',
      source: {
        type: 'base64',
        media_type: options.image.mimeType,
        data: options.image.base64,
      },
    });
  }

  const res = await fetchWithTimeout(
    'https://api.anthropic.com/v1/messages',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 1024,
        messages: [{ role: 'user', content }],
      }),
    },
    options.timeoutMs
  );

  if (!res.ok) {
    throw new Error(`Claude HTTP ${res.status}`);
  }

  const json = await res.json();
  const text = json?.content?.[0]?.text;
  if (!text || typeof text !== 'string') {
    throw new Error('Claude returned empty response');
  }

  return {
    text,
    inputTokens: json?.usage?.input_tokens || estimateTokens(prompt),
    outputTokens: json?.usage?.output_tokens || estimateTokens(text),
    model,
  };
}

async function callOpenAI(
  prompt: string,
  options: { timeoutMs: number; image?: { mimeType: string; base64: string } }
): Promise<{ text: string; inputTokens: number; outputTokens: number; model: string }> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) throw new Error('OPENAI_API_KEY not configured');

  const model = PROVIDER_RATES_INR_PER_1M.openai.model;
  const userContent: unknown =
    options.image && options.image.mimeType.startsWith('image/')
      ? [
          { type: 'text', text: prompt },
          {
            type: 'image_url',
            image_url: { url: `data:${options.image.mimeType};base64,${options.image.base64}` },
          },
        ]
      : prompt;

  const res = await fetchWithTimeout(
    'https://api.openai.com/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [{ role: 'user', content: userContent }],
      }),
    },
    options.timeoutMs
  );

  if (!res.ok) {
    throw new Error(`OpenAI HTTP ${res.status}`);
  }

  const json = await res.json();
  const text = json?.choices?.[0]?.message?.content;
  if (!text || typeof text !== 'string') {
    throw new Error('OpenAI returned empty response');
  }

  return {
    text,
    inputTokens: json?.usage?.prompt_tokens || estimateTokens(prompt),
    outputTokens: json?.usage?.completion_tokens || estimateTokens(text),
    model,
  };
}

export function extractJsonFromText(raw: string): unknown {
  const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Response is not valid JSON');
  }
}

export interface ExecuteAiParams<T> {
  userId: string;
  feature: AiFeatureName;
  prompt: string;
  preferredProvider?: 'auto' | AiProviderId;
  timeoutMs?: number;
  enableCache?: boolean;
  cacheTtlMs?: number;
  image?: { mimeType: string; base64: string };
  schema?: z.ZodType<T>;
  deterministicFallback: () => T;
}

export interface ExecuteAiResult<T> {
  data: T;
  provider: AiProviderId;
  model: string;
  isLlmGenerated: boolean;
  cached: boolean;
  usage: AiUsageLogEntry;
  errors: string[];
}

/**
 * Centralized AI orchestrator:
 * Validates rate limits, checks TTL cache, attempts configured LLM providers
 * with timeout & schema validation, falls back cleanly to deterministic computation,
 * and emits structured token + INR cost usage metadata.
 */
export async function executeWithAiFallback<T>(
  params: ExecuteAiParams<T>
): Promise<ExecuteAiResult<T>> {
  const start = Date.now();
  const caps = getProviderCapabilities();
  const cacheKey = makeCacheKey(params.feature, params.userId, params.prompt);

  if (params.enableCache && !params.image) {
    const cached = responseCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      const validated = params.schema
        ? params.schema.safeParse(cached.value)
        : ({ success: true, data: cached.value as T } as const);
      if (validated.success) {
        const usage: AiUsageLogEntry = {
          id: `usage-${Date.now()}`,
          user_id: params.userId,
          feature: params.feature,
          provider: cached.provider,
          model: cached.model,
          input_tokens: 0,
          output_tokens: 0,
          estimated_cost_inr: 0,
          latency_ms: Date.now() - start,
          status: 'success',
          cached: true,
          created_at: new Date().toISOString(),
        };
        return {
          data: validated.data,
          provider: cached.provider,
          model: cached.model,
          isLlmGenerated: cached.provider !== 'deterministic',
          cached: true,
          usage,
          errors: [],
        };
      }
    }
  }

  const rate = checkRateLimit(params.userId);
  if (!rate.allowed) {
    const fallbackData = params.deterministicFallback();
    const usage: AiUsageLogEntry = {
      id: `usage-${Date.now()}`,
      user_id: params.userId,
      feature: params.feature,
      provider: 'deterministic',
      model: PROVIDER_RATES_INR_PER_1M.deterministic.model,
      input_tokens: 0,
      output_tokens: 0,
      estimated_cost_inr: 0,
      latency_ms: Date.now() - start,
      status: 'rate_limited',
      cached: false,
      error_message: `Rate limit exceeded; retry in ${rate.retryAfterSeconds}s`,
      created_at: new Date().toISOString(),
    };
    return {
      data: fallbackData,
      provider: 'deterministic',
      model: usage.model,
      isLlmGenerated: false,
      cached: false,
      usage,
      errors: [usage.error_message || 'Rate limited'],
    };
  }

  // Order candidate providers cleanly
  const llmCandidates: ('gemini' | 'claude' | 'openai')[] = [];
  if (params.preferredProvider && params.preferredProvider !== 'auto' && params.preferredProvider !== 'deterministic') {
    if (caps[params.preferredProvider]) llmCandidates.push(params.preferredProvider);
  }
  for (const p of ['gemini', 'claude', 'openai'] as const) {
    if (caps[p] && !llmCandidates.includes(p)) {
      llmCandidates.push(p);
    }
  }

  const timeoutMs = params.timeoutMs || (params.image ? 20_000 : 12_000);
  const errors: string[] = [];

  if (params.preferredProvider !== 'deterministic') {
    for (const provider of llmCandidates) {
      try {
        const res =
          provider === 'gemini'
            ? await callGemini(params.prompt, { timeoutMs, image: params.image })
            : provider === 'claude'
            ? await callClaude(params.prompt, { timeoutMs, image: params.image })
            : await callOpenAI(params.prompt, { timeoutMs, image: params.image });

        let parsedPayload: unknown = res.text;
        if (params.schema) {
          parsedPayload = extractJsonFromText(res.text);
          const checked = params.schema.safeParse(parsedPayload);
          if (!checked.success) {
            throw new Error(`Structured validation failed: ${checked.error.issues[0]?.message || 'invalid schema'}`);
          }
          parsedPayload = checked.data;
        }

        const cost = calculateCostInr(provider, res.inputTokens, res.outputTokens);
        const usage: AiUsageLogEntry = {
          id: `usage-${Date.now()}`,
          user_id: params.userId,
          feature: params.feature,
          provider,
          model: res.model,
          input_tokens: res.inputTokens,
          output_tokens: res.outputTokens,
          estimated_cost_inr: cost,
          latency_ms: Date.now() - start,
          status: errors.length > 0 ? 'fallback' : 'success',
          cached: false,
          error_message: errors.length > 0 ? errors.join('; ') : null,
          created_at: new Date().toISOString(),
        };

        if (params.enableCache && !params.image) {
          responseCache.set(cacheKey, {
            value: parsedPayload,
            expiresAt: Date.now() + (params.cacheTtlMs || DEFAULT_CACHE_TTL_MS),
            provider,
            model: res.model,
          });
        }

        return {
          data: parsedPayload as T,
          provider,
          model: res.model,
          isLlmGenerated: true,
          cached: false,
          usage,
          errors,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`${provider}: ${msg}`);
      }
    }
  }

  // Ground-truth deterministic fallback (always available)
  const fallbackData = params.deterministicFallback();
  const status: AiUsageLogEntry['status'] =
    llmCandidates.length > 0 && errors.length > 0 ? 'fallback' : 'success';

  if (params.enableCache && !params.image) {
    responseCache.set(cacheKey, {
      value: fallbackData,
      expiresAt: Date.now() + (params.cacheTtlMs || DEFAULT_CACHE_TTL_MS),
      provider: 'deterministic',
      model: PROVIDER_RATES_INR_PER_1M.deterministic.model,
    });
  }

  const usage: AiUsageLogEntry = {
    id: `usage-${Date.now()}`,
    user_id: params.userId,
    feature: params.feature,
    provider: 'deterministic',
    model: PROVIDER_RATES_INR_PER_1M.deterministic.model,
    input_tokens: estimateTokens(params.prompt),
    output_tokens: estimateTokens(typeof fallbackData === 'string' ? fallbackData : JSON.stringify(fallbackData)),
    estimated_cost_inr: 0,
    latency_ms: Date.now() - start,
    status,
    cached: false,
    error_message: errors.length > 0 ? errors.join('; ') : null,
    created_at: new Date().toISOString(),
  };

  return {
    data: fallbackData,
    provider: 'deterministic',
    model: usage.model,
    isLlmGenerated: false,
    cached: false,
    usage,
    errors,
  };
}
