"use client";

import { Suspense } from "react";
import { ScreenBoundary } from "@/blocks/screen-boundary";
import { LoadingBlock } from "@/blocks/states";
import { tr, useLocale } from "@/core/i18n";
import { getFeature } from "@/features/registry";

/** Renders a registered feature's screen inside the shell. The title lives in the top bar. */
export function FeatureHost({ id }: { id: string }) {
  const def = getFeature(id);
  const locale = useLocale();
  if (!def) return null;
  const Screen = def.Screen;
  return (
    <ScreenBoundary key={def.id} name={tr(def.title, locale)}>
      <Suspense fallback={<LoadingBlock rows={5} />}>
        <Screen />
      </Suspense>
    </ScreenBoundary>
  );
}
