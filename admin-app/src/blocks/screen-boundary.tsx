"use client";

import { Component, type ReactNode } from "react";
import { common } from "@/core/common-messages";
import { useMessages } from "@/core/i18n";
import { ErrorState } from "./states";

/**
 * Catches a render crash inside one screen (e.g. an older API deploy missing a field)
 * and shows a clear message instead of a broken page. The rest of the console keeps working.
 */
export class ScreenBoundary extends Component<{ children: ReactNode; name: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error(`[screen:${this.props.name}]`, error); }
  render() {
    if (this.state.error) {
      return <CrashMessage name={this.props.name} error={this.state.error} onRetry={() => this.setState({ error: null })} />;
    }
    return this.props.children;
  }
}

function CrashMessage({ name, error, onRetry }: { name: string; error: Error; onRetry: () => void }) {
  const c = useMessages(common);
  return <ErrorState message={c.screenCrashed(name, error.message)} onRetry={onRetry} />;
}
