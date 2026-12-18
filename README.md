# VOGA — Agency Management System

Sistema de gestão operacional, estratégica e administrativa para agências de marketing, branding e produção de conteúdo.
Next.js 15 (App Router) + Supabase (Postgres, Auth e Storage). Multiagência desde o início: cada agência que cria conta tem seus dados isolados, o que deixa o VOGA pronto para ser vendido a outras agências.

## O que já funciona

| Área | O que faz |
| --- | --- |
| **Dashboard** | Painel da CEO com 12 indicadores, entregas por semana, alertas (atrasos, vencimentos, clientes sem planejamento, demandas sem responsável, correções, aprovações, cronogramas comprometidos), desempenho da equipe, situação dos clientes e produção da semana. Colaboradores veem o próprio painel. |
| **Clientes** | Cadastro completo, escopo mensal, valor e notas internas (só CEO/gestão), identidade estratégica, central de arquivos por pasta, demandas, produções e histórico automático. |
| **Demandas** | Lista e quadro, filtros, responsável, prazo, prioridade, anexos, comentários e aprovação. |
| **Produção de conteúdo** | Ciclo mensal em 5 etapas (Planejamento → Cards e gravações → Edição → Revisão → Aprovação do cliente), checklist das atividades, briefings, anexos por etapa e prazos em dias úteis. |
| **Correções** | Pedidas na revisão interna ou pelo cliente, com responsável, prazo e status. |
| **Equipe** | Convites por e-mail com cargo, produtividade individual, ativar/desativar acesso. |
| **Metas e desempenho** | Metas da agência ou individuais (entregas, % no prazo, produções aprovadas ou valor manual). |
| **Calendário** | Prazos, etapas, correções, gravações e reuniões no mesmo mês. |
| **Relatórios** | Por cliente e por colaborador, com exportação CSV. |
| **Portal do cliente** | O cliente vê o planejamento e os materiais do mês e aprova ou pede ajustes. |
| **Configurações** | Perfil, senha, nome da agência, dias úteis por etapa e feriados. |

### Quem vê o quê
As regras ficam no banco (Row Level Security), não só na tela:

- **CEO**: tudo. **Gestão**: tudo, exceto configurar a agência e criar CEOs.
- **Social Media**: os clientes dela, planejamento, revisão, correções e envio para aprovação.
- **Designer / Videomaker / Editor**: só as demandas e produções atribuídas, com o briefing e os arquivos daquele cliente. Nunca veem valores.
- **Cliente**: só o portal da própria empresa.

## Colocar no ar (cerca de 15 minutos)

### 1. Supabase (banco, login e arquivos)
1. Crie uma conta em [supabase.com](https://supabase.com) e um projeto novo (região *South America (São Paulo)*).
2. Em **SQL Editor**, cole todo o conteúdo de [`supabase/migrations/0001_voga_schema.sql`](supabase/migrations/0001_voga_schema.sql) e clique em **Run**.
3. Em **Project Settings → API**, copie a *Project URL* e a chave *anon public*.
4. Em **Authentication → URL Configuration**, coloque em *Site URL* o endereço final do app (ex.: `https://voga.vercel.app`) e adicione `https://voga.vercel.app/auth/callback` em *Redirect URLs*.

### 2. Vercel (hospedagem)
1. Em [vercel.com](https://vercel.com), entre com o GitHub e importe o repositório **voga**.
2. Em *Environment Variables*, adicione `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `NEXT_PUBLIC_SITE_URL` (veja [`.env.example`](.env.example)).
3. Clique em **Deploy**.

### 3. Primeiro acesso
1. Abra o app e clique em **Criar conta**. Quem se cadastra sem convite cria uma agência nova e vira CEO.
2. Em **Equipe → Convidar**, cadastre cada pessoa com e-mail e cargo. Ela entra em **Criar conta** com o mesmo e-mail e já cai na sua agência com o cargo certo.
3. Para clientes, convide com o cargo **Cliente** e escolha a empresa.

## Desenvolvimento local

```bash
npm install
cp .env.example .env.local          # preencha com os dados do Supabase
npm run dev                          # http://localhost:3000
```

Com o [Supabase CLI](https://supabase.com/docs/guides/cli) e Docker, dá para rodar tudo localmente:

```bash
npx supabase start                   # aplica a migração automaticamente
SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... npm run seed:demo   # agência de demonstração
```

O seed cria `ceo@voga.test`, `marina@voga.test` (social), `rafael@voga.test` (designer), `bruno@voga.test` (videomaker), `carla@voga.test` (editora) e `ana@lumiere.test` (cliente), todos com a senha `voga-demo-123`. **Use só em ambiente local.**

### Testes
`npm run test:db` roda a migração num Postgres em memória e verifica 30 regras de negócio e de permissão (cadastro por convite, isolamento entre agências, quem vê valores, quem edita cada etapa, fluxo de aprovação e ajustes, histórico e arquivos).

## Estrutura
```
supabase/migrations/   esquema, RLS, funções (prazos em dias úteis, avanço de etapa, aprovação) e storage
src/app/(app)/         páginas do sistema (uma pasta por aba do menu)
src/app/actions/       ações do servidor (salvar, aprovar, convidar…)
src/lib/               sessão, carregamento de dados, métricas e tipos
src/components/        componentes de interface
```
