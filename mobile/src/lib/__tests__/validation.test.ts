import { MIN_PASSWORD_LENGTH, validateEmail, validateName, validatePassword } from '../validation';

describe('validateEmail', () => {
  it('accepts a normal address, ignoring surrounding spaces', () => {
    expect(validateEmail('  student@uni.edu.tr ')).toBeNull();
  });

  it('rejects empty and malformed addresses', () => {
    expect(validateEmail('')).toBe('Enter your email.');
    expect(validateEmail('student@uni')).toBe('Enter a valid email address.');
    expect(validateEmail('student uni.edu')).toBe('Enter a valid email address.');
  });
});

describe('validatePassword', () => {
  it(`requires at least ${MIN_PASSWORD_LENGTH} characters`, () => {
    expect(validatePassword('')).toBe('Enter your password.');
    expect(validatePassword('a'.repeat(MIN_PASSWORD_LENGTH - 1))).toMatch(/at least/);
    expect(validatePassword('a'.repeat(MIN_PASSWORD_LENGTH))).toBeNull();
  });
});

describe('validateName', () => {
  it('rejects blank names', () => {
    expect(validateName('   ')).toBe('Enter your name.');
    expect(validateName('Yunus')).toBeNull();
  });
});
