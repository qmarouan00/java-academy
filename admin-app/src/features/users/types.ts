/** GET /admin/users and /admin/user-activity?email= (verified against the running API). */
export type UserRow = {
  email: string; type: "verified" | "guest" | string; firstSeen: string; lastSeen: string;
  visitCount: number; reviewCount: number; requestCount: number; lastIpHash: string;
  returning: boolean; ipCount: number; ipChanged: boolean; ipLabel: string; sharedIp: boolean; sharedIpAccounts: number; blocked: boolean;
};
export type UsersResponse = { ok: boolean; count: number; users: UserRow[] };

export type UserActivity = {
  ok: boolean; email: string; ipHash: string; blocked: boolean; revokedAt: string | null;
  reviews: { id: string; created_at: string; rating: number; message: string; course: string }[];
  traffic: { ts: string; method: string; path: string; page: string; status: number; ms: number; ipHash: string; countryCode: string; city: string }[];
  auth: { ts: string; event: string; email: string; ok: boolean; status: number; reason: string; ipHash: string; countryCode: string }[];
};
