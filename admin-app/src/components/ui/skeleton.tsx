import { cn } from "cn"
import "./skeleton.css"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("ui-skeleton", className)}
      {...props}
    />
  )
}

export { Skeleton }
