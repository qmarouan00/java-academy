import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import "./search-field.css";

/** Filter input with a leading search icon. */
export function SearchField({ className, ...props }: React.ComponentProps<typeof Input>) {
  return (
    <div className={cn("search-field", className)}>
      <Search className="search-field__icon" aria-hidden />
      <Input type="text" className="search-field__input" {...props} />
    </div>
  );
}
