'use client';

import { useLayoutEffect, useRef } from 'react';
import type { DependencyList } from 'react';

export function useUniformTableRowHeights(deps: DependencyList) {
  const tbodyRef = useRef<HTMLTableSectionElement | null>(null);

  useLayoutEffect(() => {
    const tbody = tbodyRef.current;
    if (!tbody) return;

    let frameId = 0;

    const getRows = () => Array.from(
      tbody.querySelectorAll<HTMLTableRowElement>('tr[data-report-row="true"]'),
    );

    const measure = () => {
      const rows = getRows();
      if (rows.length === 0) return;

      for (const row of rows) {
        row.style.height = 'auto';
      }

      const maxHeight = Math.ceil(
        Math.max(...rows.map((row) => row.getBoundingClientRect().height)),
      );

      for (const row of rows) {
        row.style.height = `${maxHeight}px`;
      }
    };

    const scheduleMeasure = () => {
      cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(measure);
    };

    scheduleMeasure();

    const observer = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => scheduleMeasure())
      : null;

    if (observer) {
      observer.observe(tbody);
      const table = tbody.closest('table');
      if (table) observer.observe(table);
      for (const row of getRows()) observer.observe(row);
    }

    return () => {
      cancelAnimationFrame(frameId);
      observer?.disconnect();
      for (const row of getRows()) {
        row.style.height = '';
      }
    };
  }, deps);

  return tbodyRef;
}
