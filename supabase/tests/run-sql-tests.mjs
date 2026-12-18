// Testa a migração do VOGA num Postgres em memória (PGlite), simulando
// auth/storage do Supabase e verificando regras de negócio e RLS.
// Uso: node supabase/tests/run-sql-tests.mjs
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
process.on('unhandledRejection', e => { console.error('ERRO:', e.message, '\n  em:', e.query); process.exit(1); });

const db = new PGlite();
const q = (s, p) => db.query(s, p);
let fails = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };

await db.exec(`
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'),1)-1] $$;
`).catch(async () => {
  // pgcrypto pode não existir: gen_random_uuid é nativo no PG13+
});
await db.exec(readFileSync(new URL('../migrations/0001_voga_schema.sql', import.meta.url), 'utf8')
  .replace('create extension if not exists "pgcrypto";', ''));
await db.exec(`
  grant usage on schema public, auth, storage to authenticated;
  grant all on all tables in schema public to authenticated;
  grant all on all sequences in schema public to authenticated;
  grant execute on all functions in schema public to authenticated;
  grant all on storage.objects to authenticated;
`);

const U = {
  ceo: '00000000-0000-0000-0000-000000000001',
  social: '00000000-0000-0000-0000-000000000002',
  designer: '00000000-0000-0000-0000-000000000003',
  editor: '00000000-0000-0000-0000-000000000004',
  cliente: '00000000-0000-0000-0000-000000000005',
  outra: '00000000-0000-0000-0000-000000000009',
};
async function as(user, fn) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${user}', false);`);
  try { return await fn(); } finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`); }
}
const signup = (id, email, meta = {}) => q(`insert into auth.users(id,email,raw_user_meta_data) values ($1,$2,$3)`, [id, email, meta]);

console.log('Cadastro e convites');
await signup(U.ceo, 'ceo@voga.com', { full_name: 'Josy', agency_name: 'Agência VOGA' });
const ceoP = (await q(`select * from profiles where id=$1`, [U.ceo])).rows[0];
ok(ceoP?.role === 'ceo', 'primeiro cadastro sem convite vira CEO de uma nova agência');
const ag = ceoP.agency_id;

await as(U.ceo, () => q(`insert into invites(email,full_name,role) values
  ('social@voga.com','Marina','social'),('designer@voga.com','Rafael','designer'),('editor@voga.com','Carla','editor')`));
for (const [k, e] of [['social', 'social@voga.com'], ['designer', 'designer@voga.com'], ['editor', 'editor@voga.com']]) await signup(U[k], e);
const roles = (await q(`select role from profiles where agency_id=$1 order by role`, [ag])).rows.map(r => r.role);
ok(roles.join() === 'ceo,social,designer,editor', 'convidados entram na mesma agência com o cargo certo: ' + roles.join());

await signup(U.outra, 'outra@agencia.com', { agency_name: 'Outra' });

console.log('Clientes');
const cli = await as(U.ceo, async () => {
  const c = (await q(`insert into clients(company_name, social_media_id) values ('Ateliê Lumière',$1) returning id, agency_id`, [U.social])).rows[0];
  await q(`insert into client_private(client_id, monthly_fee, internal_notes) values ($1, 4500, 'renovar em março')`, [c.id]);
  return c;
});
ok(cli.agency_id === ag, 'agency_id preenchido automaticamente');
const cli2 = await as(U.ceo, async () => (await q(`insert into clients(company_name) values ('Café Aurora') returning id`)).rows[0]);
ok((await as(U.social, () => q(`select id from clients`))).rows.length === 1, 'social vê só os próprios clientes');
ok((await as(U.designer, () => q(`select id from clients`))).rows.length === 0, 'designer não vê clientes sem demanda atribuída');
ok((await as(U.social, () => q(`select * from client_private`))).rows.length === 0, 'valor mensal oculto para não-gestores');
ok((await as(U.outra, () => q(`select id from clients`))).rows.length === 0, 'outra agência não vê nada');
let err = null;
try { await as(U.designer, () => q(`insert into clients(company_name) values ('x')`)); } catch (e) { err = e; }
ok(!!err, 'designer não cadastra cliente');

console.log('Produção mensal');
const pid = await as(U.social, async () => (await q(`select create_production($1, '2026-12-01', '2026-12-18', $2, $3, null, $4) as id`, [cli.id, U.social, U.designer, U.editor])).rows[0].id);
const st1 = (await q(`select * from production_stages where production_id=$1 and stage=1`, [pid])).rows[0];
ok(st1.status === 'andamento' && String(st1.due_on.toISOString()).startsWith('2026-12-23'), 'etapa 1 com prazo de 3 dias úteis (18/12 sex → 23/12 qua): ' + st1.due_on.toISOString().slice(0, 10));
ok((await as(U.designer, () => q(`select id from clients`))).rows.length === 1, 'designer passa a ver o cliente da produção');
ok((await as(U.designer, () => q(`select * from client_private`))).rows.length === 0, 'designer continua sem ver valores');
err = null;
try { await as(U.designer, () => q(`select advance_stage($1)`, [pid])); } catch (e) { err = e; }
ok(!!err, 'designer não conclui a etapa de planejamento');
const upd = await as(U.designer, () => q(`update production_stages set notes='x' where production_id=$1 and stage=1 returning id`, [pid]));
ok(upd.rows.length === 0, 'designer não edita a etapa 1');
await as(U.social, () => q(`update production_stages set checklist='{"i0":true}', notes='Briefing pronto' where production_id=$1 and stage=1`, [pid]));
await as(U.social, () => q(`select advance_stage($1)`, [pid]));
const ok2 = await as(U.designer, () => q(`update production_stages set checklist='{"i0":true}' where production_id=$1 and stage=2 returning id`, [pid]));
ok(ok2.rows.length === 1, 'designer edita a etapa 2');
await as(U.designer, () => q(`select advance_stage($1)`, [pid]));
await as(U.editor, () => q(`select advance_stage($1)`, [pid]));
await as(U.social, () => q(`select advance_stage($1)`, [pid]));
let p = (await q(`select current_stage, approval_status from productions where id=$1`, [pid])).rows[0];
ok(p.current_stage === 5 && p.approval_status === 'pendente', 'após a revisão vai para aprovação do cliente');

console.log('Portal do cliente');
await as(U.ceo, () => q(`insert into invites(email,full_name,role,client_id) values ('cliente@lumiere.com','Ana','cliente',$1)`, [cli.id]));
await signup(U.cliente, 'cliente@lumiere.com');
ok((await as(U.cliente, () => q(`select id from clients`))).rows.length === 1, 'cliente vê só a própria empresa');
ok((await as(U.cliente, () => q(`select id from productions`))).rows.length === 1, 'cliente vê a própria produção');
ok((await as(U.cliente, () => q(`select role from profiles where role='cliente'`))).rows.length === 1, 'cliente não lista outros clientes-usuários');
await as(U.cliente, () => q(`select review_production($1, false, 'Trocar a foto do card 3')`, [pid]));
p = (await q(`select current_stage, approval_status from productions where id=$1`, [pid])).rows[0];
const cor = (await q(`select * from corrections where production_id=$1`, [pid])).rows[0];
ok(p.current_stage === 4 && cor?.origin === 'cliente' && cor.assignee_id === U.social, 'pedido de ajuste volta para revisão e cria correção para a social');
await as(U.social, () => q(`update corrections set status='resolvida' where id=$1`, [cor.id]));
ok((await q(`select resolved_at from corrections where id=$1`, [cor.id])).rows[0].resolved_at, 'correção resolvida registra data');
await as(U.social, () => q(`select advance_stage($1)`, [pid]));
await as(U.cliente, () => q(`select review_production($1, true, 'Perfeito')`, [pid]));
p = (await q(`select current_stage, approval_status from productions where id=$1`, [pid])).rows[0];
ok(p.current_stage === 6 && p.approval_status === 'aprovado', 'aprovação conclui o ciclo');

console.log('Demandas e histórico');
const did = await as(U.social, async () => (await q(`insert into demands(client_id,title,type,assignee_id,due_date,created_by) values ($1,'Carrossel lançamento','carrossel',$2,'2026-12-20',$3) returning id`, [cli.id, U.designer, U.social])).rows[0].id);
ok((await as(U.designer, () => q(`select id from demands`))).rows.length === 1, 'designer vê a demanda atribuída');
ok((await as(U.editor, () => q(`select id from demands`))).rows.length === 0, 'editor não vê demanda de outro');
await as(U.designer, () => q(`update demands set status='aprovacao' where id=$1`, [did]));
await as(U.cliente, () => q(`select review_demand($1, true, '')`, [did]));
const d = (await q(`select status, completed_on from demands where id=$1`, [did])).rows[0];
ok(d.status === 'concluida' && d.completed_on, 'cliente aprova demanda e ela é concluída com data');
err = null;
try { await as(U.cliente, () => q(`update demands set status='aberta' where id=$1`, [did])); } catch (e) { err = e; }
const d2 = (await q(`select status from demands where id=$1`, [did])).rows[0];
ok(d2.status === 'concluida', 'cliente não altera demandas diretamente');
const hist = (await as(U.ceo, () => q(`select action from activity_log where client_id=$1 order by id`, [cli.id]))).rows.map(r => r.action);
ok(hist.includes('Demanda solicitada') && hist.includes('Conteúdo aprovado') && hist.includes('Correção solicitada'), 'histórico automático: ' + hist.length + ' registros');
ok((await as(U.cliente, () => q(`select id from activity_log where client_id=$1`, [cli2.id]))).rows.length === 0, 'cliente não vê histórico de outro cliente');

console.log('Arquivos (storage)');
const path = `${ag}/${cli.id}/abc-logo.png`;
await as(U.designer, () => q(`insert into storage.objects(bucket_id,name,owner) values ('client-files',$1,$2)`, [path, U.designer]));
ok((await as(U.designer, () => q(`select id from storage.objects`))).rows.length === 1, 'designer envia arquivo ao cliente que atende');
err = null;
try { await as(U.editor, () => q(`insert into storage.objects(bucket_id,name,owner) values ('client-files',$1,$2)`, [`${ag}/${cli2.id}/x.png`, U.editor])); } catch (e) { err = e; }
ok(!!err, 'editor não envia arquivo a cliente que não atende');
ok((await as(U.outra, () => q(`select id from storage.objects`))).rows.length === 0, 'outra agência não lê arquivos');

console.log(fails ? `\n${fails} falha(s)` : '\nTodos os testes passaram');
process.exit(fails ? 1 : 0);

