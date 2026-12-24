import { parseDecimal, parsePositiveInt } from '../numbers';

describe('parsePositiveInt', () => {
  it('accepts whole numbers from 1', () => {
    expect(parsePositiveInt(' 5 ')).toBe(5);
    expect(parsePositiveInt('12')).toBe(12);
  });

  it('rejects zero, negatives, decimals and text', () => {
    expect(parsePositiveInt('0')).toBeNull();
    expect(parsePositiveInt('-3')).toBeNull();
    expect(parsePositiveInt('2.5')).toBeNull();
    expect(parsePositiveInt('')).toBeNull();
    expect(parsePositiveInt('five')).toBeNull();
  });
});

describe('parseDecimal', () => {
  it('accepts dot and comma decimals', () => {
    expect(parseDecimal('3.5')).toBe(3.5);
    expect(parseDecimal('3,5')).toBe(3.5);
    expect(parseDecimal('4')).toBe(4);
  });

  it('returns undefined for anything else', () => {
    expect(parseDecimal('')).toBeUndefined();
    expect(parseDecimal('-1')).toBeUndefined();
    expect(parseDecimal('3.')).toBeUndefined();
    expect(parseDecimal('abc')).toBeUndefined();
  });
});
