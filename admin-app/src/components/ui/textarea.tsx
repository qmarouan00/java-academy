import * as React from "react"
import { cn } from "cn"
import "./textarea.css"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "ui-textarea",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
