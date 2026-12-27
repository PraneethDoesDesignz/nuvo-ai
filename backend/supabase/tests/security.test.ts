import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { before, test } from 'node:test';

const ME = '00000000-0000-0000-0000-000000000001';
const OTHER = '00000000-0000-0000-0000-000000000002';
const db = new PGlite();

// Runs as a role in a transaction that is always rolled back.
async function as(role: string, sql: string, claims: object = {}) {
  await db.exec('begin');
  try {
    await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
    await db.exec(`set local role ${role}`);
    const result = await db.query(sql);
    return result.affectedRows || result.rows.length;
  } finally {
    await db.exec('rollback');
  }
}
const me = { sub: ME, aal: 'aal2' };
const denied = /permission denied/;

before(async () => {
  // The parts of Supabase the migrations rely on, with its permissive default grants.
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    grant usage on schema auth, public to anon, authenticated;
    create table auth.users (id uuid primary key);
    create function auth.jwt() returns jsonb language sql stable as
      $$ select current_setting('request.jwt.claims', true)::jsonb $$;
    create function auth.uid() returns uuid language sql stable as
      $$ select (auth.jwt() ->> 'sub')::uuid $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `);
  const dir = new URL('../migrations/', import.meta.url);
  for (const file of readdirSync(dir).sort())
    await db.exec(readFileSync(new URL(file, dir), 'utf8'));
  await db.exec(`
    insert into auth.users values ('${ME}'), ('${OTHER}');
    insert into resume (user_id, track) values ('${ME}', 'developer'), ('${OTHER}', 'designer');
    insert into source_run (source) values ('freehire');
  `);
});

test('every public table has row-level security and nothing for anonymous users', async () => {
  const { rows } = await db.query<{ name: string; rls: boolean; anon: boolean }>(`
    select relname as name, relrowsecurity as rls,
      has_table_privilege('anon', oid, 'select,insert,update,delete') as anon
    from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p')`);
  assert.ok(rows.length >= 2);
  for (const t of rows) assert.deepEqual(t, { name: t.name, rls: true, anon: false });
});

test('anonymous users cannot read', async () => {
  await assert.rejects(as('anon', 'select * from resume'), denied);
  await assert.rejects(as('anon', 'select * from source_run'), denied);
});

test('the owner sees and changes only their own rows', async () => {
  assert.equal(await as('authenticated', 'select * from resume', me), 1);
  assert.equal(await as('authenticated', 'update resume set score = 50', me), 1);
  assert.equal(await as('authenticated', `insert into resume (track) values ('designer')`, me), 1);
  await assert.rejects(
    as('authenticated', `insert into resume (user_id, track) values ('${OTHER}', 'designer')`, me),
    /row-level security/,
  );
});

test('a password without MFA gives no access', async () => {
  const claims = { sub: ME, aal: 'aal1' };
  assert.equal(await as('authenticated', 'select * from resume', claims), 0);
  assert.equal(await as('authenticated', 'select * from source_run', claims), 0);
  await assert.rejects(
    as('authenticated', `insert into resume (track) values ('designer')`, claims),
    /row-level security/,
  );
});

test('the app can read source runs but not change them', async () => {
  assert.equal(await as('authenticated', 'select * from source_run', me), 1);
  await assert.rejects(as('authenticated', `update source_run set status = 'ok'`, me), denied);
});

test('the collector writes source runs and cannot touch a resume', async () => {
  assert.equal(await as('collector', `insert into source_run (source) values ('x')`), 1);
  assert.equal(await as('collector', `update source_run set status = 'ok'`), 1);
  await assert.rejects(as('collector', 'select * from resume'), denied);
  await assert.rejects(as('collector', 'delete from resume'), denied);
});
