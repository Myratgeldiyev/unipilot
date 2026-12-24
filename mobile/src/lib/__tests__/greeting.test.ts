import { greetingFor } from '../greeting';

function at(hour: number) {
  return new Date(2026, 0, 1, hour, 0);
}

describe('greetingFor', () => {
  it.each([
    [2, 'Good night'],
    [5, 'Good morning'],
    [11, 'Good morning'],
    [12, 'Good afternoon'],
    [17, 'Good afternoon'],
    [18, 'Good evening'],
    [23, 'Good evening'],
  ])('at %i:00 says "%s"', (hour, expected) => {
    expect(greetingFor(at(hour))).toBe(expected);
  });
});
