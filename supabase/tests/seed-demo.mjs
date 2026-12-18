// Popula um Supabase LOCAL com uma agência de demonstração, passando pela API
// normal (RLS e funções do banco). Uso: node supabase/tests/seed-demo.mjs
// Requer SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY do `supabase status`.
import { createClient } from "@supabase/supabase-js";

const URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const ANON = process.env.SUPABASE_ANON_KEY;
const admin = createClient(URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const PASS = "voga-demo-123";
const must = (r, what) => { if (r.error) { console.error(what, r.error); process.exit(1); } return r.data; };

async function user(email, meta) {
  must(await admin.auth.admin.createUser({ email, password: PASS, email_confirm: true, user_metadata: meta }), "createUser " + email);
  const c = createClient(URL, ANON, { auth: { persistSession: false } });
  must(await c.auth.signInWithPassword({ email, password: PASS }), "login " + email);
  const { data: { user: u } } = await c.auth.getUser();
  return { c, id: u.id };
}
const d = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const month = new Date().toISOString().slice(0, 7);

const ceo = await user("ceo@voga.test", { full_name: "Josy Martins", agency_name: "Agência VOGA" });
must(await ceo.c.from("invites").insert([
  { email: "marina@voga.test", full_name: "Marina Alves", role: "social" },
  { email: "rafael@voga.test", full_name: "Rafael Costa", role: "designer" },
  { email: "bruno@voga.test", full_name: "Bruno Lima", role: "videomaker" },
  { email: "carla@voga.test", full_name: "Carla Souza", role: "editor" },
], { defaultToNull: false }), "invites");
const marina = await user("marina@voga.test"), rafael = await user("rafael@voga.test"), bruno = await user("bruno@voga.test"), carla = await user("carla@voga.test");

const clients = must(await ceo.c.from("clients").insert([
  { company_name: "Ateliê Lumière", contact_name: "Ana Prado", segment: "Moda", instagram: "@atelielumiere", whatsapp: "11988887777", contract_start: "2026-03-01", services: ["Social media", "Produção de vídeo"], monthly_cards: 12, monthly_videos: 4, monthly_stories: 20, monthly_recordings: 1, social_media_id: marina.id, contract_status: "ativo",
    strategy: { positioning: "Alfaiataria feminina sob medida, atemporal e brasileira.", audience: "Mulheres 28–45, executivas, classe A/B, São Paulo.", tone: "Elegante, próximo, sem exageros.", pillars: "Bastidores do ateliê · Guia de estilo · Clientes reais · Coleção", creative_refs: "Toteme, The Row, editoriais em luz natural." } },
  { company_name: "Clínica Essenza", contact_name: "Dra. Lívia Torres", segment: "Saúde e estética", instagram: "@clinicaessenza", contract_start: "2026-06-10", services: ["Social media", "Design gráfico"], monthly_cards: 16, monthly_videos: 6, monthly_stories: 30, monthly_recordings: 2, social_media_id: marina.id, contract_status: "ativo" },
  { company_name: "Café Aurora", contact_name: "Pedro Nunes", segment: "Gastronomia", instagram: "@cafeaurora", contract_start: "2026-09-01", services: ["Social media", "Fotografia"], monthly_cards: 10, monthly_videos: 3, monthly_stories: 15, monthly_recordings: 1, social_media_id: marina.id, contract_status: "ativo" },
  { company_name: "Casa Nobre Imóveis", contact_name: "Ricardo Lemos", segment: "Imobiliário", contract_status: "onboarding", services: ["Branding", "Site"], monthly_cards: 8, monthly_videos: 2 },
], { defaultToNull: false }).select(), "clients");
const [lum, ess, cafe] = clients;
must(await ceo.c.from("client_private").insert(clients.map((c, i) => ({ client_id: c.id, monthly_fee: [4800, 6200, 3500, 5200][i], internal_notes: i === 0 ? "Renovação em março. Cliente sensível a prazo." : null }))), "private");

// Produções: uma em cada etapa
const mk = async (c, cli) => must(await c.rpc("create_production", { p_client: cli.id, p_month: `${month}-01`, p_start: d(-6), p_social: marina.id, p_designer: rafael.id, p_videomaker: bruno.id, p_editor: carla.id }), "production");
const pLum = await mk(marina.c, lum), pEss = await mk(marina.c, ess), pCafe = await mk(marina.c, cafe);
await marina.c.from("production_stages").update({ notes: "Calendário: 12 posts (3/semana)\nPautas: nova coleção, bastidores, depoimentos\nLegendas: ver documento anexo\nBriefing designer: paleta off-white e preto, tipografia serifada\nBriefing videomaker: 2 reels no ateliê, luz natural, manhã", checklist: { i0: true, i1: true, i2: true, i3: true } }).eq("production_id", pLum).eq("stage", 1);
must(await marina.c.rpc("advance_stage", { p_production: pLum }), "adv");
must(await rafael.c.rpc("advance_stage", { p_production: pLum }), "adv");
must(await carla.c.rpc("advance_stage", { p_production: pLum }), "adv");
must(await marina.c.rpc("advance_stage", { p_production: pLum }), "adv"); // → aprovação
must(await marina.c.rpc("advance_stage", { p_production: pEss }), "adv"); // → etapa 2
// Café Aurora fica no planejamento, com prazo vencido
await ceo.c.from("production_stages").update({ due_on: d(-1) }).eq("production_id", pCafe).eq("stage", 1);

must(await marina.c.from("demands").insert([
  { client_id: lum.id, title: "Carrossel lançamento coleção verão", type: "carrossel", priority: "alta", status: "andamento", assignee_id: rafael.id, due_date: d(1), created_by: marina.id, description: "5 lâminas, fotos do lookbook, CTA para agendamento." },
  { client_id: lum.id, title: "Reels bastidores da prova", type: "video", status: "aberta", assignee_id: carla.id, due_date: d(3), created_by: marina.id },
  { client_id: ess.id, title: "Cards procedimento de bioestimulador", type: "card", status: "aprovacao", assignee_id: rafael.id, due_date: d(0), created_by: marina.id },
  { client_id: ess.id, title: "Gravação depoimentos de pacientes", type: "gravacao", priority: "urgente", status: "aberta", assignee_id: bruno.id, due_date: d(-2), created_by: marina.id },
  { client_id: cafe.id, title: "Stories cardápio de inverno", type: "stories", status: "aberta", due_date: d(2), created_by: marina.id },
  { client_id: cafe.id, title: "Post inauguração segunda unidade", type: "card", status: "concluida", assignee_id: rafael.id, due_date: d(-3), created_by: marina.id },
], { defaultToNull: false }), "demands");
must(await marina.c.from("corrections").insert([
  { client_id: ess.id, description: "Ajustar a cor do logo no card 2 (usar a versão dourada)", assignee_id: rafael.id, requested_by: marina.id, due_date: d(1) },
  { client_id: lum.id, description: "Legenda do reels 1 está acima de 2.200 caracteres", assignee_id: marina.id, requested_by: marina.id, due_date: d(-1), origin: "interna" },
], { defaultToNull: false }), "corrections");
must(await ceo.c.from("goals").insert([
  { title: "40 entregas no mês", scope: "agencia", metric: "entregas", target: 40, period: `${month}-01` },
  { title: "90% das entregas no prazo", scope: "agencia", metric: "no_prazo", target: 90, period: `${month}-01` },
  { title: "Rafael: 20 entregas", scope: "colaborador", profile_id: rafael.id, metric: "entregas", target: 20, period: `${month}-01` },
], { defaultToNull: false }), "goals");
must(await ceo.c.from("events").insert([
  { title: "Gravação no ateliê", date: d(2), time: "09:00", type: "Gravação", client_id: lum.id, owner_id: bruno.id },
  { title: "Reunião de resultados", date: d(4), time: "15:00", type: "Reunião", client_id: ess.id, owner_id: marina.id },
], { defaultToNull: false }), "events");

// Cliente do portal
must(await ceo.c.from("invites").insert({ email: "ana@lumiere.test", full_name: "Ana Prado", role: "cliente", client_id: lum.id }), "invite client");
await user("ana@lumiere.test");

console.log("Demo pronta. Senha de todos:", PASS);
console.log("ceo@voga.test · marina@voga.test · rafael@voga.test · bruno@voga.test · carla@voga.test · ana@lumiere.test (cliente)");
