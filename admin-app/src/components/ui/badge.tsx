import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import "./badge.css"

const badgeVariants = cva("ui-badge group/badge",
  {
    variants: {
      variant: {
        default: "ui-badge--variant-default",
        secondary: "ui-badge--variant-secondary",
        destructive: "ui-badge--variant-destructive",
        outline: "ui-badge--variant-outline",
        ghost: "ui-badge--variant-ghost",
        link: "ui-badge--variant-link",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
