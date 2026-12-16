import {
  moveRow,
  sameRows,
  toEditorRows,
  toNavEntries,
  toReportEntries,
  updateRow,
  type EditorRow,
} from './editorState';
import { mergeLayout } from './layout';

const rows: EditorRow[] = [
  { key: 'a', label: '', hidden: false, section: 'Service' },
  { key: 'b', label: '', hidden: false, section: 'Money' },
  { key: 'c', label: '', hidden: false, section: 'Back office' },
];
const keys = (r: EditorRow[]) => r.map((x) => x.key);

describe('moveRow', () => {
  it('moves up and down', () => {
    expect(keys(moveRow(rows, 1, -1))).toEqual(['b', 'a', 'c']);
    expect(keys(moveRow(rows, 1, 1))).toEqual(['a', 'c', 'b']);
  });

  it('leaves the list as it is at the edges and does not change its input', () => {
    expect(keys(moveRow(rows, 0, -1))).toEqual(['a', 'b', 'c']);
    expect(keys(moveRow(rows, 2, 1))).toEqual(['a', 'b', 'c']);
    expect(keys(rows)).toEqual(['a', 'b', 'c']);
  });
});

describe('editor state', () => {
  it('is dirty after a move or an edit and clean again when undone', () => {
    const moved = moveRow(rows, 0, 1);
    expect(sameRows(moved, rows)).toBe(false);
    expect(sameRows(moveRow(moved, 1, -1), rows)).toBe(true);
    expect(sameRows(updateRow(rows, 'b', { label: '  ' }), rows)).toBe(true);
    expect(sameRows(updateRow(rows, 'b', { label: 'Till' }), rows)).toBe(false);
    expect(sameRows(updateRow(rows, 'b', { hidden: true }), rows)).toBe(false);
  });

  it('saves the whole list in order; blank names and default sections as null', () => {
    const defaults: Record<string, 'Service' | 'Money' | 'Back office'> = {
      a: 'Service',
      b: 'Money',
      c: 'Back office',
    };
    const edited = updateRow(updateRow(moveRow(rows, 2, -1), 'c', { label: ' Stock ', section: 'Service' }), 'a', {
      hidden: true,
    });
    expect(toNavEntries(edited, (k) => defaults[k])).toEqual([
      { key: 'a', label: null, hidden: true, section: null },
      { key: 'c', label: 'Stock', hidden: false, section: 'Service' },
      { key: 'b', label: null, hidden: false, section: null },
    ]);
    expect(toReportEntries(edited)[1]).toEqual({ key: 'c', label: 'Stock', hidden: false });
  });

  it('reset: an empty saved list gives the default rows', () => {
    const defaults = [
      { id: 'x', section: 'Money' as const },
      { id: 'y', section: 'Service' as const },
    ];
    expect(
      toEditorRows(
        mergeLayout(defaults, (d) => d.id, []),
        (d) => d.section,
      ),
    ).toEqual([
      { key: 'x', label: '', hidden: false, section: 'Money' },
      { key: 'y', label: '', hidden: false, section: 'Service' },
    ]);
  });
});
