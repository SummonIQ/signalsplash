'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

export type ResizableTableColumn = {
  key: string;
  defaultWidth: number;
  minWidth?: number;
  resizable?: boolean;
};

type DividerOffset = {
  key: string;
  left: number;
  leftRatio: number;
};

function readStoredColumnWidths<T extends ResizableTableColumn>(storageKey: string, columns: T[]) {
  if (typeof window === 'undefined') return {};

  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return {};

    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};

    return columns.reduce<Record<string, number>>((stored, column) => {
      const value = parsed[column.key];
      if (typeof value === 'number' && Number.isFinite(value)) {
        stored[column.key] = Math.max(column.minWidth ?? 72, value);
      }
      return stored;
    }, {});
  } catch {
    return {};
  }
}

export function useResizableTableColumns<T extends ResizableTableColumn>(
  columns: T[],
  options?: { storageKey?: string },
) {
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>(() => (
    options?.storageKey ? readStoredColumnWidths(options.storageKey, columns) : {}
  ));
  const [activeDividerKey, setActiveDividerKey] = useState<string | null>(null);

  const getColumnWidth = (column: T) => columnWidths[column.key] ?? column.defaultWidth;
  const totalTableWidth = columns.reduce((total, column) => total + getColumnWidth(column), 0);
  let accumulatedWidth = 0;
  const dividerOffsets = columns.reduce<DividerOffset[]>((offsets, column) => {
    accumulatedWidth += getColumnWidth(column);
    if (column.resizable !== false) {
      offsets.push({
        key: column.key,
        left: accumulatedWidth,
        leftRatio: totalTableWidth > 0 ? accumulatedWidth / totalTableWidth : 0,
      });
    }
    return offsets;
  }, []);

  function startColumnResize(event: ReactPointerEvent<HTMLElement>, column: T) {
    if (column.resizable === false) return;

    event.preventDefault();
    event.stopPropagation();

    const startX = event.clientX;
    const startWidth = getColumnWidth(column);
    setActiveDividerKey(column.key);

    function handlePointerMove(moveEvent: PointerEvent) {
      const nextWidth = Math.max(column.minWidth ?? 72, startWidth + moveEvent.clientX - startX);
      setColumnWidths((current) => ({ ...current, [column.key]: nextWidth }));
    }

    function handlePointerUp() {
      setActiveDividerKey(null);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    }

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  }

  useEffect(() => {
    if (!options?.storageKey || typeof window === 'undefined') return;

    try {
      window.localStorage.setItem(options.storageKey, JSON.stringify(columnWidths));
    } catch {
      return;
    }
  }, [columnWidths, options?.storageKey]);

  return {
    activeDividerKey,
    dividerOffsets,
    getColumnWidth,
    totalTableWidth,
    startColumnResize,
  };
}

export function ResizableTableFrame({
  totalTableWidth,
  children,
}: {
  totalTableWidth: number;
  children: ReactNode;
}) {
  return (
    <div className="relative" style={{ minWidth: totalTableWidth }}>
      {children}
    </div>
  );
}

export function ResizableTableDividerOverlay<T extends ResizableTableColumn>({
  activeDividerKey,
  columns,
  dividerOffsets,
  startColumnResize,
}: {
  activeDividerKey: string | null;
  columns: T[];
  dividerOffsets: DividerOffset[];
  startColumnResize: (event: ReactPointerEvent<HTMLElement>, column: T) => void;
}) {
  const columnByKey = new Map(columns.map((column) => [column.key, column]));

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {dividerOffsets.map((divider) => {
        const column = columnByKey.get(divider.key);
        if (!column) return null;

        return (
          <span
            key={divider.key}
            role="separator"
            aria-orientation="vertical"
            onPointerDown={(event) => startColumnResize(event, column)}
            className="group/divider pointer-events-auto absolute inset-y-0 -translate-x-1/2 cursor-col-resize touch-none"
            style={{ left: `${divider.leftRatio * 100}%`, width: 22 }}
          >
            <span
              className={`absolute left-1/2 inset-y-0 w-px -translate-x-1/2 transition-opacity group-hover/divider:opacity-100 ${
                activeDividerKey === divider.key ? 'bg-white/[0.14] opacity-100' : 'bg-white/[0.08] opacity-0'
              }`}
            />
          </span>
        );
      })}
    </div>
  );
}
