'use client';

import type { HTMLAttributes, ReactNode, TableHTMLAttributes, ThHTMLAttributes, TdHTMLAttributes } from 'react';
import { forwardRef } from 'react';
import { ScrollShadow } from '@/components/scroll-shadow';

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ');
}

type ContainerProps = HTMLAttributes<HTMLDivElement>;

export const DataTableContainer = forwardRef<HTMLDivElement, ContainerProps>(
  function DataTableContainer({ className, children, ...rest }, ref) {
    return (
      <div
        ref={ref}
        className={cx(
          'rounded-xl border dashboard-card dashboard-card-quiet dashboard-card-border-only overflow-hidden',
          className,
        )}
        {...rest}
      >
        <ScrollShadow axes="horizontal" size="md" scrollClassName="overflow-y-hidden">{children}</ScrollShadow>
      </div>
    );
  },
);

type DataTableProps = TableHTMLAttributes<HTMLTableElement> & {
  fixedLayout?: boolean;
};

export const DataTable = forwardRef<HTMLTableElement, DataTableProps>(
  function DataTable({ className, fixedLayout, ...rest }, ref) {
    return (
      <table
        ref={ref}
        className={cx('w-full text-sm', fixedLayout && 'table-fixed', className)}
        {...rest}
      />
    );
  },
);

type DataTableHeadProps = HTMLAttributes<HTMLTableSectionElement> & {
  /** Subtle dark background tint applied across the head row. Defaults to true. */
  tinted?: boolean;
};

export const DataTableHead = forwardRef<HTMLTableSectionElement, DataTableHeadProps>(
  function DataTableHead({ className, tinted = true, ...rest }, ref) {
    return (
      <thead
        ref={ref}
        className={cx(tinted && 'bg-black/30', className)}
        {...rest}
      />
    );
  },
);

type DataTableHeaderRowProps = HTMLAttributes<HTMLTableRowElement>;

export const DataTableHeaderRow = forwardRef<HTMLTableRowElement, DataTableHeaderRowProps>(
  function DataTableHeaderRow({ className, ...rest }, ref) {
    return (
      <tr
        ref={ref}
        className={cx('border-b border-white/[0.06]', className)}
        {...rest}
      />
    );
  },
);

type DataTableHeaderCellProps = ThHTMLAttributes<HTMLTableCellElement> & {
  align?: 'left' | 'right' | 'center';
};

export const DataTableHeaderCell = forwardRef<HTMLTableCellElement, DataTableHeaderCellProps>(
  function DataTableHeaderCell({ className, align = 'left', ...rest }, ref) {
    const alignClass = align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';
    return (
      <th
        ref={ref}
        className={cx(
          'group relative border-r border-white/[0.025] px-4 py-4 text-xs font-medium text-zinc-500 first:pl-6 last:border-r-0 last:pr-6',
          alignClass,
          className,
        )}
        {...rest}
      />
    );
  },
);

type DataTableBodyProps = HTMLAttributes<HTMLTableSectionElement>;

export const DataTableBody = forwardRef<HTMLTableSectionElement, DataTableBodyProps>(
  function DataTableBody({ className, ...rest }, ref) {
    return (
      <tbody
        ref={ref}
        className={cx('divide-y divide-white/[0.04]', className)}
        {...rest}
      />
    );
  },
);

type DataTableRowProps = HTMLAttributes<HTMLTableRowElement> & {
  /** Apply hover background. Defaults to true. */
  interactive?: boolean;
};

export const DataTableRow = forwardRef<HTMLTableRowElement, DataTableRowProps>(
  function DataTableRow({ className, interactive = true, ...rest }, ref) {
    return (
      <tr
        ref={ref}
        className={cx(interactive && 'transition-colors hover:bg-white/[0.02]', className)}
        {...rest}
      />
    );
  },
);

type DataTableCellProps = TdHTMLAttributes<HTMLTableCellElement> & {
  align?: 'left' | 'right' | 'center';
};

export const DataTableCell = forwardRef<HTMLTableCellElement, DataTableCellProps>(
  function DataTableCell({ className, align = 'left', ...rest }, ref) {
    const alignClass = align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';
    return (
      <td
        ref={ref}
        className={cx(
          'border-r border-white/[0.025] px-4 py-3 first:pl-6 last:border-r-0 last:pr-6',
          alignClass,
          className,
        )}
        {...rest}
      />
    );
  },
);

type EmptyCellProps = {
  colSpan: number;
  children: ReactNode;
  className?: string;
};

/** Convenience cell for empty/loading states that should span every column without inheriting cell borders. */
export function DataTableMessageCell({ colSpan, children, className }: EmptyCellProps) {
  return (
    <td colSpan={colSpan} className={cx('px-6 py-6 text-sm text-zinc-500', className)}>
      {children}
    </td>
  );
}
