import { TestBed } from '@angular/core/testing';
import { Api } from '../../../core/network/api';
import { SUPABASE } from '../../../core/network/supabase';
import { ResumeService } from './resume.service';

const labels = { rules: 2, roles: [1], projects: [], education: [], bullets: [] };

function setUp(rows: any[]) {
  const removed: string[] = [];
  const answer = (data: unknown) => {
    const query: any = Promise.resolve({ data, error: null });
    for (const step of ['eq', 'is', 'select', 'single']) query[step] = () => query;
    query.maybeSingle = () => Promise.resolve({ data: rows[0] ?? null, error: null });
    return query;
  };
  const supabase = {
    auth: { getUser: async () => ({ data: { user: { id: 'me' } }, error: null }) },
    storage: {
      from: () => ({
        upload: async () => ({ error: null }),
        remove: async (paths: string[]) => (removed.push(...paths), { data: paths, error: null }),
      }),
    },
    from: () => ({
      select: () => answer(rows),
      insert: (row: object) => (rows.push({ id: 'r1', content: null, ...row }), answer(null)),
      update: (row: object) => (Object.assign(rows[0], row), answer({ id: 'r1' })),
    }),
  };
  TestBed.configureTestingModule({ providers: [{ provide: SUPABASE, useValue: supabase }] });
  return { service: TestBed.inject(ResumeService), removed };
}

describe('ResumeService', () => {
  it('keeps one row through uploads and edits, and removes the replaced file', async () => {
    const rows: any[] = [];
    const { service, removed } = setUp(rows);
    await service.save(new File(['x'], 'a.pdf'), 'one');
    const first = rows[0].file_path;
    await service.saveText((await service.current())!, 'two');
    expect(removed).toEqual([]);
    await service.save(new File(['x'], 'b.pdf'), 'three');
    expect(rows.length).toBe(1);
    expect(rows[0]).toMatchObject({ file_name: 'b.pdf', parsed_text: 'three' });
    expect(removed).toEqual([first]);
  });

  it('does not reuse results judged by older rules', async () => {
    const line = (result: string) => ({
      start: 1,
      end: 1,
      result,
      startsWithAction: true,
      tense: 'past',
      question: '',
    });
    const easy = { ...labels, rules: undefined, roles: [], bullets: [line('clear')] };
    const content = { earlier: [{ text: 'Led reviews', labels: easy, edits: [] }] };
    const { service } = setUp([{ id: 'r1', parsed_text: 'Led reviews', content }]);
    const strict = { ...labels, roles: [], bullets: [line('none')] };
    TestBed.inject(Api).post = async <T>() => strict as T;
    const done = await service.analyse((await service.current())!);
    expect(done.content!.labels.bullets[0].result).toBe('none');
    expect(done.content!.labels.rules).toBe(2);
  });

  it('remembers checked results after an edit, and asks for a new analysis', async () => {
    const rows = [
      { id: 'r1', file_path: 'p', parsed_text: 'old', content: { labels, confirmed: true } },
    ];
    const { service } = setUp(rows);
    await service.saveText((await service.current())!, 'new');
    const current = (await service.current())!;
    expect(current.content).toBeNull();
    expect(current.earlier).toEqual([{ text: 'old', labels, edits: [] }]);

    const rewrite = { edits: [{ start: 1, end: 1, rewrite: 'new', note: '' }], after: labels };
    const rewritten = { ...current, content: { labels, confirmed: true, rewrite } };
    await service.saveText(rewritten, 'new');
    const { earlier } = (await service.current())!;
    expect(earlier.map((e) => e.text)).toEqual(['old', 'new', 'new']);

    await service.confirmAnalysis({ ...current, content: { labels, confirmed: false } });
    expect((await service.current())!.earlier.length).toBe(1);
  });
});
