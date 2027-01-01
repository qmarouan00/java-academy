import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import "./setting-row.css";

/** A list of settings rows (switches, numbers…). Renders a <fieldset> so a group has one legend. */
export function SettingList({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="setting-list">
      <legend className="visually-hidden">{legend}</legend>
      {children}
    </fieldset>
  );
}

/** Label (+ hint) on the left, control on the right, optional unit after the control. */
export function SettingRow({ htmlFor, label, hint, unit, children }: {
  htmlFor: string;
  label: string;
  hint?: React.ReactNode;
  unit?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="setting-row">
      <div className="setting-row__text">
        <Label htmlFor={htmlFor}>{label}</Label>
        {hint ? <div className="setting-row__hint">{hint}</div> : null}
      </div>
      <div className="setting-row__control">
        {children}
        {unit !== undefined ? <span className="setting-row__unit">{unit}</span> : null}
      </div>
    </div>
  );
}

/** Stacked label + control. */
export function Field({ htmlFor, label, children, className }: { htmlFor: string; label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("field", className)}>
      <Label htmlFor={htmlFor} className="field__label">{label}</Label>
      {children}
    </div>
  );
}

export function FieldGrid({ children, columns = 2 }: { children: React.ReactNode; columns?: 2 | 3 }) {
  return <div className={cn("field-grid", columns === 3 && "field-grid--three")}>{children}</div>;
}

export function FormActions({ children }: { children: React.ReactNode }) {
  return <div className="form-actions">{children}</div>;
}
