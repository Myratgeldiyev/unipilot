import { actionView, citationLabel, formatCost, parseCitations, uniqueCitations } from '../chat-format';

describe('citations', () => {
  it('parses stored JSON and drops malformed entries', () => {
    const parsed = parseCitations([
      { file_id: 'f1', file_name: 'Lecture 5.pdf', page: 14, excerpt: 'Chain rule' },
      { file_id: 'f2', file_name: 'Notes.docx', page: null },
      { nope: true },
      'text',
    ]);
    expect(parsed).toEqual([
      { file_id: 'f1', file_name: 'Lecture 5.pdf', page: 14, excerpt: 'Chain rule' },
      { file_id: 'f2', file_name: 'Notes.docx', page: null, excerpt: '' },
    ]);
    expect(parseCitations(null)).toEqual([]);
  });

  it('labels pages and removes repeats', () => {
    const [withPage, withoutPage] = parseCitations([
      { file_id: 'f1', file_name: 'Lecture 5.pdf', page: 14 },
      { file_id: 'f2', file_name: 'Notes.docx', page: null },
    ]);
    expect(citationLabel(withPage)).toBe('Lecture 5.pdf · p. 14');
    expect(citationLabel(withoutPage)).toBe('Notes.docx');
    expect(uniqueCitations([withPage, withoutPage, { ...withPage, excerpt: 'other' }])).toHaveLength(2);
  });
});

describe('actionView', () => {
  it('maps each status to how it is shown', () => {
    expect(actionView({ status: 'pending', operation: 'update', summary: 'Set HW 1 to 18/20' })).toEqual({
      kind: 'pending',
      label: 'Set HW 1 to 18/20',
    });
    expect(actionView({ status: 'applied', operation: 'create', summary: 'Added Midterm' }).kind).toBe('undoable');
    expect(actionView({ status: 'applied', operation: 'delete', summary: 'Delete HW 1' }).label).toBe(
      'Delete HW 1 — confirmed',
    );
    expect(actionView({ status: 'cancelled', operation: 'delete', summary: 'Delete HW 1' }).kind).toBe('done');
    expect(actionView({ status: 'undone', operation: 'create', summary: 'Added Midterm' }).label).toBe(
      'Added Midterm — undone',
    );
  });
});

describe('formatCost', () => {
  it('rounds to cents and hides tiny amounts', () => {
    expect(formatCost(0.004)).toBe('< $0.01');
    expect(formatCost(3.456)).toBe('$3.46');
  });
});
