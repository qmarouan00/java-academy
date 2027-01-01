import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FeatureHost } from "@/shell/feature-host";
import { LoadingBlock } from "@/blocks/states";
import { features, getFeature } from "@/features/registry";

export function generateStaticParams() {
  return features.map((f) => ({ feature: f.id }));
}

export async function generateMetadata({ params }: PageProps<"/[feature]">) {
  const { feature } = await params;
  return { title: getFeature(feature)?.title.fr ?? "Console" }; // server metadata uses the default locale
}

async function Resolved({ params }: { params: PageProps<"/[feature]">["params"] }) {
  const { feature } = await params;
  if (!getFeature(feature)) notFound();
  return <FeatureHost id={feature} />;
}

export default function FeaturePage({ params }: PageProps<"/[feature]">) {
  return (
    <Suspense fallback={<LoadingBlock rows={5} />}>
      <Resolved params={params} />
    </Suspense>
  );
}
