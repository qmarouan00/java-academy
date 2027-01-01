"use client";

import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import "./detail-sheet.css";

/** Right-hand drawer for a row's details: the list stays in view, no modal detour. */
export function DetailSheet({ open, onOpenChange, title, description, children, footer }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="detail-sheet">
        <SheetHeader className="detail-sheet__header">
          <SheetTitle className="detail-sheet__title">{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : null}
        </SheetHeader>
        <div className="detail-sheet__body">{children}</div>
        {footer ? <SheetFooter className="detail-sheet__footer">{footer}</SheetFooter> : null}
      </SheetContent>
    </Sheet>
  );
}

/** <dl> of label/value pairs inside a DetailSheet. */
export function DetailFields({ children }: { children: React.ReactNode }) {
  return <dl className="detail-fields">{children}</dl>;
}

export function DetailField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="detail-field">
      <dt className="detail-field__label">{label}</dt>
      <dd className="detail-field__value">{children}</dd>
    </div>
  );
}

/** Secondary action on the left, primary on the right. */
export function DetailActions({ children }: { children: React.ReactNode }) {
  return <div className="detail-actions">{children}</div>;
}
