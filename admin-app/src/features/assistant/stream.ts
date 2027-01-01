/** Reads the assistant's server-sent events: { meta } { tool } { delta } { done } { error }. */
export type AssistantEvent =
  | { meta: { model: string; mode: string } }
  | { tool: { name: string; label: string } }
  | { delta: string }
  | { done: true; model: string }
  | { error: string };

export async function* readEvents(res: Response): AsyncGenerator<AssistantEvent> {
  if (!res.body) return;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let cut: number;
    while ((cut = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      for (const line of block.split("\n")) {
        if (!line.startsWith("data:")) continue;
        try { yield JSON.parse(line.slice(5).trim()) as AssistantEvent; } catch { /* ignore a malformed chunk */ }
      }
    }
  }
}
