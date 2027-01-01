"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { common } from "@/core/common-messages";
import { fmtNumber } from "@/core/format";
import { useMessages } from "@/core/i18n";
import { cn } from "@/lib/utils";
import "./data-table.css";

export type Column<T> = {
  id: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  /** Makes the column sortable. */
  sortValue?: (row: T) => string | number;
  /** Right-aligned tabular numbers. */
  numeric?: boolean;
  /** Takes the remaining width; content truncates with an ellipsis. */
  grow?: boolean;
  nowrap?: boolean;
  muted?: boolean;
  /** Hide the column when the page container is narrower than this size. */
  hideBelow?: "md" | "lg" | "xl" | "2xl";
  /** Extra semantic class from the feature's own CSS. */
  className?: string;
};


function cellClass<T>(c: Column<T>) {
  return cn(
    c.numeric && "data-table__cell--numeric",
    c.grow && "data-table__cell--grow",
    c.nowrap && "data-table__cell--nowrap",
    c.muted && "data-table__cell--muted",
    c.hideBelow && `data-table__cell--from-${c.hideBelow}`,
    c.className,
  );
}

/** Sortable, paginated table. Only the current page is rendered. */
export function DataTable<T>({ rows, columns, rowKey, onRowClick, initialSort, pageSize = 20, label }: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  initialSort?: { id: string; dir: "asc" | "desc" };
  pageSize?: number;
  label: string;
}) {
  const c = useMessages(common);
  const SIZES = Object.fromEntries(["10", "20", "50", "100"].map((n) => [n, `${n} ${c.perPage}`]));
  const [sort, setSort] = useState(initialSort);
  const [size, setSize] = useState(String(pageSize));
  // The page resets whenever the data set, page size or sort changes (derived, no effect needed).
  const [pageState, setPageState] = useState({ key: "", page: 0 });

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.id === sort?.id);
    if (!col?.sortValue || !sort) return rows;
    const get = col.sortValue;
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const x = get(a), y = get(b);
      return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "fr", { numeric: true })) * dir;
    });
  }, [rows, columns, sort]);

  const per = Number(size);
  const pages = Math.max(1, Math.ceil(sorted.length / per));
  const resetKey = `${rows.length}|${size}|${sort?.id ?? ""}|${sort?.dir ?? ""}`;
  const current = pageState.key === resetKey ? Math.min(pageState.page, pages - 1) : 0;
  const setPage = (page: number) => setPageState({ key: resetKey, page });
  const slice = sorted.slice(current * per, current * per + per);

  const toggle = (id: string) =>
    setSort((s) => (s?.id !== id ? { id, dir: "asc" } : s.dir === "asc" ? { id, dir: "desc" } : undefined));

  return (
    <div className="data-table">
      <div className="data-table__frame">
        <Table aria-label={label}>
          <TableHeader>
            <TableRow>
              {columns.map((c) => {
                const active = sort?.id === c.id;
                return (
                  <TableHead key={c.id} className={cellClass(c)} aria-sort={active ? (sort!.dir === "asc" ? "ascending" : "descending") : undefined}>
                    {c.sortValue ? (
                      <button type="button" onClick={() => toggle(c.id)} className={cn("data-table__sort", c.numeric && "data-table__sort--numeric")}>
                        {c.header}
                        {active
                          ? (sort!.dir === "asc" ? <ArrowUp className="data-table__sort-icon" aria-hidden /> : <ArrowDown className="data-table__sort-icon" aria-hidden />)
                          : <ChevronsUpDown className="data-table__sort-icon data-table__sort-icon--idle" aria-hidden />}
                      </button>
                    ) : c.header}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {slice.map((row) => (
              <TableRow
                key={rowKey(row)}
                className={cn(onRowClick && "data-table__row--clickable")}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={onRowClick ? (e) => { if (e.key === "Enter") onRowClick(row); } : undefined}
                tabIndex={onRowClick ? 0 : undefined}
              >
                {columns.map((c) => (
                  <TableCell key={c.id} className={cellClass(c)}>
                    {c.grow ? <span className="data-table__truncate">{c.cell(row)}</span> : c.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="data-table__footer">
        <span className="data-table__range">
          {sorted.length ? c.rangeOf(fmtNumber(current * per + 1), fmtNumber(Math.min(sorted.length, current * per + per)), fmtNumber(sorted.length)) : c.noResult}
        </span>
        <nav className="data-table__pager" aria-label={c.pagination}>
          <Select value={size} onValueChange={(v) => setSize(String(v))} items={SIZES}>
            <SelectTrigger size="sm" className="data-table__page-size" aria-label={c.rowsPerPage}><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(SIZES).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
          </Select>
          <Button variant="outline" size="icon-sm" aria-label={c.previousPage} disabled={current === 0} onClick={() => setPage(current - 1)}><ChevronLeft /></Button>
          <span className="data-table__page">{current + 1} / {pages}</span>
          <Button variant="outline" size="icon-sm" aria-label={c.nextPage} disabled={current >= pages - 1} onClick={() => setPage(current + 1)}><ChevronRight /></Button>
        </nav>
      </div>
    </div>
  );
}
