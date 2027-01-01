import type { LucideIcon } from "lucide-react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import "./panel.css";

/**
 * The standard titled card. Screens are mostly grids of Panels.
 * <Panel icon={Activity} title="Trafic" description="Requêtes reçues" actions={<Tabs …/>}>…</Panel>
 */
export function Panel({ icon: Icon, title, description, actions, children, className, bodyClassName, as = "section" }: {
  icon?: LucideIcon;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Semantic element for the panel root. */
  as?: "section" | "article" | "aside";
}) {
  const Root = as;
  return (
    <Root className={cn("panel", className)} aria-label={typeof title === "string" ? title : undefined}>
      <Card size="sm" className="panel__card">
        <CardHeader className="panel__header">
          <CardTitle className="panel__title">{Icon ? <Icon className="panel__icon" aria-hidden /> : null}{title}</CardTitle>
          {description ? <CardDescription className="panel__description">{description}</CardDescription> : null}
          {actions ? <CardAction className="panel__actions">{actions}</CardAction> : null}
        </CardHeader>
        {children !== undefined ? <CardContent className={cn("panel__body", bodyClassName)}>{children}</CardContent> : null}
      </Card>
    </Root>
  );
}
