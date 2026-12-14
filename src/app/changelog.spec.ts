import { CHANGELOG } from './changelog';

describe('CHANGELOG', () => {
  it('ist absteigend nach Version sortiert, ohne doppelte Einträge', () => {
    const nums = CHANGELOG.map((r) => +r.version.split('.')[1]);
    expect(nums).toEqual([...nums].sort((a, b) => b - a));
    expect(new Set(nums).size).toBe(nums.length);
    expect(CHANGELOG.every((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date) && r.changes.length)).toBe(true);
  });
});
