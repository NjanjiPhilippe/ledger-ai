import { pageItems } from './page-items';

describe('pageItems', () => {
  it('keeps the ends and the neighbours of the current page, and marks the gaps', () => {
    expect(pageItems(0, 50)).toEqual([0, 1, null, 49]);
    expect(pageItems(10, 50)).toEqual([0, null, 9, 10, 11, null, 49]);
    expect(pageItems(49, 50)).toEqual([0, null, 48, 49]);
  });

  it('shows every page of a short list, and nothing for an empty one', () => {
    expect(pageItems(0, 1)).toEqual([0]);
    expect(pageItems(1, 3)).toEqual([0, 1, 2]);
    expect(pageItems(0, 0)).toEqual([]);
  });
});
