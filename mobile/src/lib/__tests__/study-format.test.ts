import { formatDuration, groupByDate, studyTimeRange } from '../study-format';

describe('study formatting', () => {
  it('shows a time range from start and duration', () => {
    expect(studyTimeRange('18:00', 90)).toBe('18:00–19:30');
    expect(studyTimeRange('23:30:00', 60)).toBe('23:30–00:30');
  });

  it('formats durations', () => {
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(60)).toBe('1 h');
    expect(formatDuration(95)).toBe('1 h 35 min');
  });

  it('groups by date in ascending order', () => {
    const groups = groupByDate(
      [{ d: '2027-03-03', n: 1 }, { d: '2027-03-01', n: 2 }, { d: '2027-03-03', n: 3 }],
      (item) => item.d,
    );
    expect(groups.map((g) => [g.date, g.items.map((i) => i.n)])).toEqual([
      ['2027-03-01', [2]],
      ['2027-03-03', [1, 3]],
    ]);
  });
});
