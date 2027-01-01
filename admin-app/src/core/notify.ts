import { toast } from "sonner";

/** Run a mutation; toast the outcome. Returns undefined on failure so callers can skip the refresh. */
export async function act<T>(fn: () => Promise<T>, success: string): Promise<T | undefined> {
  try {
    const result = await fn();
    toast.success(success);
    return result;
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Action impossible");
    return undefined;
  }
}
