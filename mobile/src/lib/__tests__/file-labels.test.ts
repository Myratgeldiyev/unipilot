import { fileStatusLabel, safeFileName } from '../file-labels';

describe('safeFileName', () => {
  it('keeps storage keys plain, including Turkish names', () => {
    expect(safeFileName('Hafta 3 – Türev Çalışma.pdf')).toBe('Hafta_3_Turev_Calisma.pdf');
    expect(safeFileName('!!!')).toBe('file');
  });

  it('keeps the end of very long names so the extension survives', () => {
    const name = `${'a'.repeat(200)}.pdf`;
    expect(safeFileName(name)).toHaveLength(80);
    expect(safeFileName(name).endsWith('.pdf')).toBe(true);
  });
});

describe('fileStatusLabel', () => {
  it('describes each state', () => {
    expect(fileStatusLabel({ status: 'indexed', page_count: 12, error: null })).toBe('12 pages · Searchable');
    expect(fileStatusLabel({ status: 'indexed', page_count: 1, error: null })).toBe('1 page · Searchable');
    expect(fileStatusLabel({ status: 'indexed', page_count: null, error: null })).toBe('Searchable');
    expect(fileStatusLabel({ status: 'uploaded', page_count: null, error: null })).toBe('Not searchable yet');
    expect(fileStatusLabel({ status: 'failed', page_count: null, error: 'Too blurry' })).toBe('Too blurry');
  });
});
