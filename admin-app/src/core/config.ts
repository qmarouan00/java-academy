import "server-only";

/**
 * Server-side configuration. The ONLY place that reads process.env.
 * Targets are configured through the environment, so no production URL lives in the repo.
 *
 *   ADMIN_TARGETS='[{"id":"local","label":"Local","url":"http://127.0.0.1:3333"}]'
 */
export type Target = { id: string; label: string; url: string };

const FALLBACK: Target[] = [{ id: "local", label: "Local", url: "http://127.0.0.1:3333" }];

function parseTargets(raw: string | undefined): Target[] {
  if (!raw) return FALLBACK;
  try {
    const list = JSON.parse(raw) as unknown;
    if (!Array.isArray(list)) throw new Error("ADMIN_TARGETS must be a JSON array");
    const targets = list.map((t): Target => {
      const { id, label, url } = t as Partial<Target>;
      if (!id || !label || !url) throw new Error("each target needs id, label and url");
      const parsed = new URL(url);
      if (!/^https?:$/.test(parsed.protocol)) throw new Error(`target ${id}: http(s) only`);
      return { id, label, url: parsed.origin };
    });
    return targets.length ? targets : FALLBACK;
  } catch (err) {
    throw new Error(`Invalid ADMIN_TARGETS: ${(err as Error).message}`);
  }
}

export const targets: Target[] = parseTargets(process.env.ADMIN_TARGETS);

export function findTarget(id: string | undefined): Target {
  return targets.find((t) => t.id === id) ?? targets[0];
}

export const COOKIE_SESSION = "admin_session";
export const COOKIE_TARGET = "admin_target";
