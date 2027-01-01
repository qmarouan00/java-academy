"use client";

import { AlertCircle, Inbox, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { common } from "@/core/common-messages";
import { useMessages } from "@/core/i18n";
import "./states.css";

/** Skeleton lines while data loads. */
export function LoadingBlock({ rows = 3 }: { rows?: number }) {
  const c = useMessages(common);
  return (
    <div className="state-loading" aria-busy="true" aria-label={c.loading}>
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="state-loading__line" />)}
    </div>
  );
}

/** A request failed: say what, offer a retry. */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const c = useMessages(common);
  return (
    <div role="alert" className="state-message state-message--error">
      <AlertCircle className="state-message__icon" aria-hidden />
      <p className="state-message__text">{message}</p>
      {onRetry ? <Button variant="outline" size="sm" onClick={onRetry}><RefreshCw data-icon="inline-start" /> {c.retry}</Button> : null}
    </div>
  );
}

/** Nothing to show yet: name the situation and what would fill it. */
export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="state-message">
      <Inbox className="state-message__icon" aria-hidden />
      <p className="state-message__title">{title}</p>
      {hint ? <p className="state-message__text">{hint}</p> : null}
    </div>
  );
}
