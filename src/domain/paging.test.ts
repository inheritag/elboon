import { describe, expect, it } from 'vitest';
import { pageTokens, paginate } from './paging';

describe('paginate', () => {
  it('slices a 1-based page and reports totals', () => {
    const window = paginate(['a', 'b', 'c', 'd', 'e'], 2, 2);
    expect(window).toEqual({
      items: ['c', 'd'],
      page: 2,
      pages: 3,
      total: 5,
      pageSize: 2
    });
  });

  it('clamps out-of-range pages and treats an empty list as page 1', () => {
    expect(paginate(['a', 'b', 'c'], 99, 2).page).toBe(2);
    expect(paginate(['a', 'b'], 0, 2).page).toBe(1);
    expect(paginate([], 4, 24)).toEqual({
      items: [],
      page: 1,
      pages: 1,
      total: 0,
      pageSize: 24
    });
  });
});

describe('pageTokens', () => {
  it('shows all page numbers when there are seven or fewer pages', () => {
    expect(pageTokens(1, 1)).toEqual([1]);
    expect(pageTokens(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('formats start, middle, and end windows with ellipses', () => {
    expect(pageTokens(1, 99)).toEqual([1, 2, 3, 4, '…', 99]);
    expect(pageTokens(3, 99)).toEqual([1, 2, 3, 4, '…', 99]);
    expect(pageTokens(4, 99)).toEqual([1, 2, 3, 4, 5, '…', 99]);
    expect(pageTokens(50, 99)).toEqual([1, '…', 49, 50, 51, '…', 99]);
    expect(pageTokens(96, 99)).toEqual([1, '…', 95, 96, 97, 98, 99]);
    expect(pageTokens(97, 99)).toEqual([1, '…', 96, 97, 98, 99]);
    expect(pageTokens(99, 99)).toEqual([1, '…', 96, 97, 98, 99]);
  });
});
