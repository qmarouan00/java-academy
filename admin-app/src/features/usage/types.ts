/** GET /api/admin/features and /api/admin/ai-usage (feature shapes verified against seeded data). */
export type FeatureStat = { feature: string; page: string; count: number; users: number; failures: number; failureRate: number; avgMs: number; lastSeen: string | null };
export type Topic = { topic: string; page: string; views: number; completions: number; completionRate: number };
export type FeaturesResponse = {
  ok: boolean;
  snapshotCoverage: { id: string; label: string; count: number }[];
  totalEvents: number; failures: number; uniqueUsers: number;
  features: FeatureStat[];
  byPage: { page: string; count: number; failures: number }[];
  topics: Topic[];
  zeroHitSearches: { query: string; page: string; count: number }[];
  daily: { day: string; count: number; failures: number }[];
};

export type AiUsageResponse = {
  ok: boolean; total: number; failures: number; failureRate: number; byok: number; serverKey: number; retries: number; repairs: number;
  promptTokens: number; completionTokens: number; avgMs: number;
  byTier: { tier: string; count: number; failures: number; avgMs: number }[];
  byModel: { model: string; count: number; failures: number; tokens: number; avgMs: number }[];
  bySource: { source: string; subject: string; count: number; failures: number }[];
  daily: { day: string; count: number; failures: number; serverKey: number; tokens: number }[];
};
