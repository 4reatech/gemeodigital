# Documentação técnica — Gêmeo Digital

Manual completo para desenvolvedores. Cobre arquitetura, telas, lógica de simulação, sistema de CSS, fluxo de dados e tudo que você precisa para entender e expandir o projeto sem precisar ler o código linha por linha.

---

## Índice

1. [O que é o projeto](#1-o-que-é-o-projeto)
2. [Como iniciar localmente](#2-como-iniciar-localmente)
3. [Estrutura de pastas](#3-estrutura-de-pastas)
4. [Sistema de rotas](#4-sistema-de-rotas)
5. [Telas — o que cada uma faz](#5-telas--o-que-cada-uma-faz)
6. [Componentes reutilizáveis](#6-componentes-reutilizáveis)
7. [Layouts](#7-layouts)
8. [Dados mockados](#8-dados-mockados)
9. [Tipos TypeScript](#9-tipos-typescript)
10. [Lógica da simulação in silico](#10-lógica-da-simulação-in-silico)
11. [Motor de decisão clínica](#11-motor-de-decisão-clínica)
12. [Sistema de CSS](#12-sistema-de-css)
13. [Fluxo de dados de ponta a ponta](#13-fluxo-de-dados-de-ponta-a-ponta)
14. [Como adicionar novas funcionalidades](#14-como-adicionar-novas-funcionalidades)
15. [Limitações e avisos do protótipo](#15-limitações-e-avisos-do-protótipo)

---

## 1. O que é o projeto

O **Gêmeo Digital** é uma aplicação React de front-end que simula uma plataforma clínica oncológica. Ela representa o conceito de **digital twin** aplicado à medicina: cada paciente cadastrado tem um modelo computacional que pode receber intervenções terapêuticas simuladas (ensaio *in silico*) para estimar resposta ao tratamento, toxicidade e projeção tumoral.

**Objetivo do protótipo:** demonstrar visualmente como uma interface de apoio à decisão clínica oncológica poderia funcionar. Não há backend, banco de dados ou integração com sistemas reais.

**Pilha de tecnologias:**

| Tecnologia | Versão | Papel |
|---|---|---|
| React | 19 | Renderização de UI |
| TypeScript | 5 | Tipagem estática |
| Vite | 6 | Bundler e servidor de dev |
| React Router | 7 | Roteamento client-side |
| CSS puro | — | Estilização (sem Tailwind, Bootstrap ou UI libs) |

Nenhuma biblioteca de UI externa é usada. Todos os componentes foram escritos do zero.

---

## 2. Como iniciar localmente

```bash
# 1. Instalar dependências
npm install

# 2. Rodar em desenvolvimento
npm run dev
# → abre em http://127.0.0.1:5173

# 3. Build de produção
npm run build

# 4. Pré-visualizar o build
npm run preview
```

**Ponto de entrada de desenvolvimento:** `http://127.0.0.1:5173`

Se o Vite escolher outra porta (ex: 5174), a URL correta aparece no terminal após `npm run dev`.

**Pacientes mockados prontos para testar:**

```
/pacientes/2041   → Carlos H. M.   (CRÍTICO — CPNPC III-B)
/pacientes/1987   → Maria A. S.    (ATENÇÃO — Carcinoma pulmonar)
/pacientes/2102   → Roberto C. F.  (ESTÁVEL — Melanoma)
/pacientes/2067   → Fernanda L. K. (CRÍTICO — Carcinoma renal IV)
```

**Fluxo de demonstração completo:**

```
/ → /login → /dashboard → /pacientes/2041 → /pacientes/2041/simulação
```

---

## 3. Estrutura de pastas

```
gemeodigital/
├── public/               → arquivos estáticos servidos diretamente (favicon, etc.)
├── src/
│   ├── main.tsx          → ponto de entrada: monta React, carrega BrowserRouter e global.css
│   ├── App.tsx           → casca raiz: apenas renderiza <AppRoutes />
│   │
│   ├── routes/
│   │   └── AppRoutes.tsx → mapa completo de rotas da aplicação
│   │
│   ├── styles/
│   │   └── global.css    → ÚNICO arquivo CSS global (todas as classes utilitárias em pt-BR)
│   │
│   ├── types/            → contratos TypeScript (sem lógica, apenas tipos)
│   │   ├── paciente.ts
│   │   ├── simulação.ts
│   │   ├── alerta.ts
│   │   ├── consulta.ts
│   │   ├── exame.ts
│   │   ├── profissional.ts
│   │   └── relatório.ts
│   │
│   ├── data/             → dados mockados (substitui um backend/API)
│   │   ├── mockPacientes.ts              → 4 pacientes + helper getPacienteById()
│   │   ├── mockTratamentosSimulacao.ts   → 21 intervenções terapêuticas
│   │   ├── mockAlertas.ts                → alertas clínicos simulados
│   │   ├── mockConsultas.ts              → agenda de consultas simulada
│   │   ├── mockExames.ts                 → exames laboratoriais e de imagem
│   │   ├── mockProfissionais.ts          → equipe multiprofissional simulada
│   │   └── mockRelatorios.ts             → relatórios clínicos simulados
│   │
│   ├── utils/
│   │   └── clinicalDecisionSupport.ts   → motor de apoio à decisão (flags, checklist, pendências)
│   │
│   ├── layouts/          → estrutura visual das páginas (com ou sem sidebar)
│   │   ├── MainLayout/   → layout principal: Navbar + conteúdo (+ Sidebar opcional)
│   │   └── AuthLayout/   → layout de autenticação: logo + formulário centralizado
│   │
│   ├── components/       → componentes reutilizáveis (sem lógica de negócio própria)
│   │   ├── Button/
│   │   ├── Input/        → exporta Input, Select e Textarea
│   │   ├── Card/
│   │   ├── Modal/
│   │   ├── Table/
│   │   ├── Tabs/
│   │   ├── StatusBadge/
│   │   ├── RiskBadge/
│   │   ├── EmptyState/
│   │   ├── FileUpload/
│   │   ├── Navbar/
│   │   ├── Sidebar/
│   │   ├── PatientCard/
│   │   ├── AlertCard/
│   │   ├── MetricCard/
│   │   ├── TreatmentCard/
│   │   ├── VirtualPatient/
│   │   ├── AppliedTreatmentChip/
│   │   ├── SimulationToolbox/
│   │   ├── SimulationResults/
│   │   ├── ClinicalReviewPanel/
│   │   └── ClinicalSafetyNotice/
│   │
│   └── pages/            → cada pasta = uma tela da aplicação
│       ├── Home/
│       ├── Login/
│       ├── Cadastro/
│       ├── RecuperarSenha/
│       ├── Dashboard/
│       ├── Pacientes/
│       ├── NovoPaciente/
│       ├── DetalhesPaciente/
│       ├── Anamnese/
│       ├── Histórico/
│       ├── Resultados/
│       ├── Exames/
│       ├── EnsaioInSilico/   → tela mais complexa do projeto
│       ├── Simulação/        → alias de rota para EnsaioInSilico
│       ├── TomadaDecisao/
│       ├── Alertas/
│       ├── Triagens/         → alias de rota para Dashboard
│       ├── Consultas/
│       ├── Relatórios/
│       ├── Profissionais/
│       └── Configurações/
│
├── README.md             → guia rápido de uso
├── DOCS.md               → este arquivo (documentação técnica completa)
├── package.json
├── tsconfig.json
└── vite.config.ts
```

**Convenção de organização:** cada componente e página tem sua própria pasta com o arquivo `.tsx` e o `.css` correspondente no mesmo diretório (co-localização). O arquivo CSS de cada componente/página é importado apenas por ele.

---

## 4. Sistema de rotas

Todas as rotas estão em `src/routes/AppRoutes.tsx`. O BrowserRouter é provido por `main.tsx`.

### Grupos de rotas

```
/                           → Home (landing page pública)

── Autenticação ─────────────────────────────────────────
/login                      → Login
/cadastro                   → Cadastro de profissional
/recuperar-senha            → Recuperação de senha

── Triagem ──────────────────────────────────────────────
/dashboard                  → Dashboard (visão de risco de todos os pacientes)
/triagens                   → alias de /dashboard (usado na Navbar)

── Pacientes ────────────────────────────────────────────
/pacientes                  → Lista de pacientes
/pacientes/novo             → Formulário de cadastro de paciente

── Perfil do paciente (:id = ID mockado, ex: '2041') ────
/pacientes/:id              → DetalhesPaciente (perfil completo)
/pacientes/:id/anamnese     → Anamnese (formulário de sintomas)
/pacientes/:id/resultados   → Resultados (biomarcadores)
/pacientes/:id/histórico    → Histórico (linha do tempo)
/pacientes/:id/exames       → Exames do paciente
/pacientes/:id/simulação    → Simulação (alias para EnsaioInSilico com paciente)
/pacientes/:id/tomada-decisão → TomadaDecisao

── Simulação sem contexto ───────────────────────────────
/ensaio-in-silico           → EnsaioInSilico (sem :id — usa paciente padrão)

── Módulos de gestão ────────────────────────────────────
/alertas                    → Alertas clínicos
/consultas                  → Agenda de consultas
/exames                     → Central de exames
/relatórios                 → Relatórios clínicos
/profissionais              → Equipe multiprofissional
/configurações              → Configurações do perfil

── Redirects ────────────────────────────────────────────
/novopaciente               → redireciona para /pacientes/novo
/dadospaciente/:id          → redireciona para /pacientes
*                           → redireciona para / (fallback)
```

### Como ler o :id nas páginas

Todas as páginas dentro de `/pacientes/:id/*` usam `useParams` do React Router para ler o ID:

```tsx
const { id } = useParams();
const paciente = getPacienteById(id); // busca em mockPacientes.ts
```

Se o ID não existir no mock, a página exibe "Paciente não encontrado."

---

## 5. Telas — o que cada uma faz

### Home (`/`)
**Arquivo:** `src/pages/Home/Home.tsx` + `Home.css`

Landing page pública. Apresenta o conceito da plataforma com o personagem animado do gêmeo digital (construído em CSS puro, sem SVG ou imagens). Tem links para Login e Cadastro.

O personagem `.gemeo-digital` é composto por divs com animações CSS: cabeça, corpo, núcleo com "AI", linhas pulsantes e halo.

---

### Login (`/login`)
**Arquivo:** `src/pages/Login/Login.tsx`

Formulário de acesso. Ao submeter, redireciona para `/dashboard` após 350ms (simulação de latência). Usa `AuthLayout` (logo + card centralizado). Tem botão SSO que exibe um erro simulado.

---

### Cadastro (`/cadastro`)
**Arquivo:** `src/pages/Cadastro/Cadastro.tsx`

Formulário de cadastro de profissional de saúde (CRM, especialidade, instituição). Ao submeter, redireciona para `/dashboard`. Usa `AuthLayout`.

---

### Recuperar Senha (`/recuperar-senha`)
**Arquivo:** `src/pages/RecuperarSenha/RecuperarSenha.tsx`

Campo de e-mail + botão. Ao submeter, exibe mensagem simulada de envio. Não há envio real de e-mail.

---

### Dashboard (`/dashboard` e `/triagens`)
**Arquivo:** `src/pages/Dashboard/Dashboard.tsx` + `Dashboard.css`

Página principal após login. Exibe:

- **KPIs de triagem:** contagem de pacientes críticos, em atenção, estáveis e total (calculados em tempo real a partir de `mockPacientes`).
- **Revisão clínica do painel:** conta flags críticas e casos com dados pendentes usando `getClinicalReview()`.
- **Tabela de pacientes:** lista todos os pacientes com busca por nome/CPF/ID. Ao clicar em "Ver painel", navega para `/pacientes/:id`.
- **Modais:** busca avançada e filtro por status/diagnóstico/período (visuais, sem filtro real no backend).

A busca da tabela usa `useMemo` — recalcula apenas quando o texto de busca muda.

---

### Pacientes (`/pacientes`)
**Arquivo:** `src/pages/Pacientes/Pacientes.tsx` + `Pacientes.css`

Grade de cartões `PatientCard`. Tem campo de busca (nome/diagnóstico) e filtro por status (crítico/atenção/estável). Filtragem feita com `useMemo` no cliente. Botão "Novo paciente" leva para `/pacientes/novo`.

---

### Novo Paciente (`/pacientes/novo`)
**Arquivo:** `src/pages/NovoPaciente/NovoPaciente.tsx`

Formulário de cadastro de paciente (dados pessoais + upload de documentos). Ao submeter, `salvo` vira `true`, o texto do botão muda para "Salvando..." e após 650ms redireciona para `/pacientes`. Sem persistência real.

---

### Detalhes do Paciente (`/pacientes/:id`)
**Arquivo:** `src/pages/DetalhesPaciente/DetalhesPaciente.tsx` + `DetalhesPaciente.css`

Perfil completo do paciente com 4 abas:

| Aba | Conteúdo |
|---|---|
| **Dados e Exames** | Informações clínicas, alerta ativo, `ClinicalReviewPanel`, métricas (`MetricCard`), documentos |
| **Histórico** | Linha do tempo de eventos clínicos (`paciente.histórico`) |
| **Sintomas diários** | Botões de sintomas comuns + lista de registros recentes |
| **Upload exames** | Formulário de labs (NLR, ALT, etc.) + `FileUpload` para DICOM/PDF |

Tem também:
- Herói do paciente: avatar colorido por status, nome, diagnóstico, estágio, idade.
- Botões de ação rápida: "Ver exames" (abre modal), "Simular" e "Tomar decisão".
- Modal de galeria de exames: lista documentos com visualizador lateral simulado.

---

### Anamnese (`/pacientes/:id/anamnese`)
**Arquivo:** `src/pages/Anamnese/Anamnese.tsx`

Formulário de registro clínico: queixa principal, início dos sintomas, história da doença atual e observações. Sem persistência real — apenas visual.

---

### Histórico (`/pacientes/:id/histórico`)
**Arquivo:** `src/pages/Histórico/Histórico.tsx`

Linha do tempo dos eventos clínicos de `paciente.histórico`. Cada item exibe título, data e descrição. Usa a classe `.linha-tempo` definida em `global.css`.

---

### Resultados (`/pacientes/:id/resultados`)
**Arquivo:** `src/pages/Resultados/Resultados.tsx`

Grade de `MetricCard` com os biomarcadores de `paciente.metricas`. Cada cartão mostra nome, valor atual, unidade e faixa de referência. A cor do cartão reflete o status (`crítico`, `atenção`, `estável`).

---

### Exames (`/pacientes/:id/exames` e `/exames`)
**Arquivo:** `src/pages/Exames/Exames.tsx`

Tabela de exames usando `mockExames`. Colunas: nome, paciente, tipo, data/ciclo, status. Tem área de upload rápido com `FileUpload`. Acessível tanto pelo perfil do paciente quanto pelo menu lateral.

---

### Ensaio In Silico (`/pacientes/:id/simulação` e `/ensaio-in-silico`)
**Arquivo:** `src/pages/EnsaioInSilico/EnsaioInSilico.tsx`

**A tela mais complexa do projeto.** Toda a lógica de simulação acontece aqui. Veja a seção [10. Lógica da simulação](#10-lógica-da-simulação-in-silico) para detalhes completos.

Layout em 3 colunas:
- **Esquerda:** `SimulationToolbox` — biblioteca de tratamentos filtrados por perfil tumoral.
- **Centro:** `VirtualPatient` — boneco animado que recebe tratamentos por arrasto ou toque.
- **Direita:** `SimulationResults` — métricas de resposta, toxicidade, projeção tumoral e relatório PDF.

---

### Tomada de Decisão (`/pacientes/:id/tomada-decisão`)
**Arquivo:** `src/pages/TomadaDecisao/TomadaDecisao.tsx`

Exibe a recomendação do gêmeo digital (texto fixo por enquanto) + formulário de justificativa clínica obrigatória. Ao confirmar, exibe mensagem de registro simulado. Estado `confirmado` alterna o texto de feedback.

---

### Alertas (`/alertas`)
**Arquivo:** `src/pages/Alertas/Alertas.tsx`

Lista alertas de `mockAlertas` agrupados por nível: crítico → atenção → informativo. Cada alerta é renderizado por `AlertCard`, que tem botões para ir à tomada de decisão ou à simulação do paciente.

---

### Consultas (`/consultas`)
**Arquivo:** `src/pages/Consultas/Consultas.tsx`

Tabela de `mockConsultas` com paciente, profissional, especialidade, data/horário e status. Sem funcionalidade de agendamento real.

---

### Relatórios (`/relatórios`)
**Arquivo:** `src/pages/Relatórios/Relatórios.tsx`

Tabela de `mockRelatorios` com título, período, autor, data de atualização e status (finalizado/rascunho).

---

### Profissionais (`/profissionais`)
**Arquivo:** `src/pages/Profissionais/Profissionais.tsx`

Tabela de `mockProfissionais` com nome, CRM, especialidade, instituição e status (ativo/convidado/inativo).

---

### Configurações (`/configurações`)
**Arquivo:** `src/pages/Configurações/Configurações.tsx`

Formulário com nome, e-mail, criticidade padrão e tema. Sem persistência real.

---

## 6. Componentes reutilizáveis

Todos os componentes ficam em `src/components/`. Cada um tem seu próprio `.css` importado apenas por ele. Nenhum componente faz fetch ou acessa dados diretamente — recebem tudo via props.

### Componentes de UI base

| Componente | Arquivo | O que faz |
|---|---|---|
| `Button` | `Button/Button.tsx` | Botão com 4 variantes: `primario`, `secundario`, `fantasma`, `perigo`. Aceita `icon` opcional. |
| `Input` | `Input/Input.tsx` | Exporta 3 campos: `Input` (texto), `Select` (dropdown), `Textarea` (área de texto). Todos com `label` e `error` opcionais. |
| `Card` | `Card/Card.tsx` | Contêiner com cabeçalho opcional (título + subtítulo + ações). |
| `Modal` | `Modal/Modal.tsx` | Janela de diálogo com sobreposição. Fecha ao clicar fora. Aceita `footer` com botões de ação. |
| `Table` | `Table/Table.tsx` | Tabela genérica com tipagem `Table<T>`. Recebe `columns` (com `render` customizado) e `data`. |
| `Tabs` | `Tabs/Tabs.tsx` | Barra de abas horizontais. Controlada externamente com `active` e `onChange`. |

### Componentes de status e feedback

| Componente | O que faz |
|---|---|
| `StatusBadge` | Emblema colorido para 15 status diferentes (crítico, atenção, estável, agendada, etc.) |
| `RiskBadge` | Emblema para 3 níveis de risco de tratamento (baixo, médio, alto) |
| `EmptyState` | Estado vazio com ícone, título e descrição |
| `FileUpload` | Área de arrasto de arquivo (visual, sem upload real) |

### Componentes de navegação

| Componente | O que faz |
|---|---|
| `Navbar` | Barra superior: logo, 5 links principais, avatar do usuário |
| `Sidebar` | Menu lateral: 7 links do módulo clínico. Usado em páginas com `<MainLayout withSidebar>` |

### Componentes de paciente e clínico

| Componente | Props principais | O que faz |
|---|---|---|
| `PatientCard` | `paciente` | Cartão resumido: avatar + nome + diagnóstico + status + "Ver painel" |
| `AlertCard` | `alerta` | Cartão de alerta: título, descrição, variáveis monitoradas, botões de ação |
| `MetricCard` | `metric` | Cartão de biomarcador: nome, valor, unidade, referência. Cor pelo status |
| `ClinicalReviewPanel` | `paciente`, `compact?` | Painel com flags de segurança, dados necessários, pendências e checklist |
| `ClinicalSafetyNotice` | `compact?` | Banner de aviso: "simulações não substituem avaliação médica" |

### Componentes de simulação

| Componente | Props principais | O que faz |
|---|---|---|
| `SimulationToolbox` | `treatments`, `appliedIds`, `onApply`, `perfilLabel` | Biblioteca lateral de tratamentos com busca e agrupamento por categoria |
| `TreatmentCard` | `treatment`, `applied`, `onApply` | Cartão arrastável/clicável de tratamento. Registra ID no `dataTransfer` para drag-and-drop |
| `VirtualPatient` | `paciente`, `appliedTreatments`, `isDragOver`, `message`, callbacks | Boneco animado com zona de arrasto e lista de tratamentos aplicados |
| `AppliedTreatmentChip` | `treatment`, `onRemove` | Etiqueta removível que representa um tratamento já aplicado |
| `SimulationResults` | `paciente`, `appliedTreatments`, `summary`, `recalculating`, `onRecalculate` | Coluna direita com 5 cartões de métricas + relatório em 3 páginas + exportação PDF |

---

## 7. Layouts

### `MainLayout`
**Arquivo:** `src/layouts/MainLayout/MainLayout.tsx`

Usado por todas as páginas após o login. Estrutura:
```
<div layout-principal>
  <Navbar />         ← sempre visível
  <div corpo>
    [<Sidebar />]    ← somente se withSidebar={true}
    <main conteúdo>  ← children da página
  </div>
</div>
```

Páginas que usam `withSidebar`: `Pacientes`, `Exames`, `Consultas`, `Relatórios`, `Profissionais`, `Configurações`.

### `AuthLayout`
**Arquivo:** `src/layouts/AuthLayout/AuthLayout.tsx`

Usado por Login, Cadastro e RecuperarSenha. Centraliza o formulário na tela com o logo "Gêmeo Digital" no topo.

---

## 8. Dados mockados

Todos os dados ficam em `src/data/`. Não há chamadas de API, fetch, localStorage ou qualquer persistência. Os dados são arrays/objetos TypeScript importados diretamente pelas páginas.

### `mockPacientes.ts`

Os 4 pacientes do sistema. São a base de praticamente tudo.

| ID | Nome | Diagnóstico | Status | scoreRisco | Particularidade |
|---|---|---|---|---|---|
| 2041 | Carlos H. M. | CPNPC III-B | crítico | 8.7 | ALT/AST elevados, ciclo 18, progressão tumoral |
| 1987 | Maria A. S. | Carcinoma pulmonar II-B | atenção | 6.1 | PCR elevado, tosse persistente |
| 2102 | Roberto C. F. | Melanoma II-A | estável | 3.2 | Todos biomarcadores normais, resposta sustentada |
| 2067 | Fernanda L. K. | Carcinoma renal IV | crítico | 7.9 | LDH 410, PCR 20, ECOG 2, ciclo 1 |

**Helper exportado:**
```ts
getPacienteById(id?: string) → Paciente | undefined
```
Usado em todas as páginas que leem `:id` via `useParams`.

### `mockTratamentosSimulacao.ts`

21 intervenções terapêuticas organizadas em grupos:

| Grupo | Tratamentos | Perfis |
|---|---|---|
| Imunoterapia | Pembrolizumabe, Nivolumabe, Atezolizumabe | CPNPC, Melanoma |
| Duplo bloqueio | Ipilimumabe + Nivolumabe | Melanoma, Renal |
| Quimio/Alvo CPNPC | Carboplatina+Pemetrexede, Erlotinibe, Osimertinibe | CPNPC |
| Alvo Melanoma | Dabrafenibe+Trametinibe, Encorafenibe+Binimetinibe | Melanoma |
| TKI/VEGFR Renal | Cabozantinibe, Axitinibe, Lenvatinibe+Pembrolizumabe | Renal |
| Suporte universal | Corticoterapia, Hidratação, Oxigenoterapia, Fisioterapia, Ajuste de dose | Todos |
| Diagnóstico | Biopsia líquida, Confirmação iRECIST, Painel hepático, Tratamento experimental | Todos |

**Campos que alimentam a simulação:**
- `impactoResposta`: adicionado à `chanceResposta` base (positivo = melhora resposta)
- `impactoRisco`: adicionado à `toxicidade` base (**negativo = reduz toxicidade** — usado nos tratamentos de suporte)
- `perfis`: filtra quais tratamentos aparecem para cada paciente

### Outros arquivos mock

| Arquivo | Consumidor | Conteúdo |
|---|---|---|
| `mockAlertas.ts` | `Alertas.tsx`, `AlertCard` | 5 alertas (2 críticos, 2 atenção, 1 informativo) |
| `mockConsultas.ts` | `Consultas.tsx` | 3 consultas (2 agendadas, 1 realizada) |
| `mockExames.ts` | `Exames.tsx` | 3 exames (TC, PET-CT, painel lab) |
| `mockProfissionais.ts` | `Profissionais.tsx` | 3 profissionais (oncologista, radiologista, patologista) |
| `mockRelatorios.ts` | `Relatórios.tsx` | 2 relatórios (1 finalizado, 1 rascunho) |

---

## 9. Tipos TypeScript

Todos os tipos ficam em `src/types/`. Nenhum arquivo de tipo contém lógica — apenas definições.

### `paciente.ts`

```ts
type StatusPaciente = 'crítico' | 'atenção' | 'estável'
type MetricaClinica  → biomarcador com nome, valor, unidade, referência, tendência, status
type EventoHistorico → evento da linha do tempo (id, data, título, descrição, status)
type SintomaPaciente → registro de sintoma (id, data, nome, intensidade 1–5, observação)
type DocumentoPaciente → arquivo clínico (id, nome, tipo, data, formato)
type Paciente        → estrutura completa do paciente (todos os campos acima)
```

O campo `scoreRisco` (0–10) é especialmente importante: ele reduz a `chanceResposta` calculada em `buildSummary()`.

### `simulação.ts`

```ts
type CancerProfile    = 'cpnpc' | 'melanoma' | 'renal' | 'todos'
type TreatmentRisk    = 'baixo' | 'médio' | 'alto'
type TreatmentCategory = 'Medicamento' | 'Tratamento' | 'Terapia' | 'Procedimento'

type SimulationTreatment → intervenção terapêutica (id, nome, categoria, impactoResposta, impactoRisco, perfis, biomarcadores...)
type SimulationSummary   → resultado da simulação (chanceResposta, toxicidade, risco, tumor90d, interação, previsão, alerta, recomendacao, benefício, perfilTumoral, tempoEfeito)
```

### Outros tipos

```ts
alerta.ts      → Alerta (id, pacienteId, paciente, título, nível, tempo, variáveis...)
consulta.ts    → Consulta (id, pacienteId, profissional, especialidade, data, horário, status)
exame.ts       → Exame (id, pacienteId, nome, tipo, data, ciclo, status, resumo)
profissional.ts → Profissional (id, nome, crm, especialidade, instituição, email, status)
relatório.ts   → Relatório (id, título, período, autor, status, atualizadoEm)
```

---

## 10. Lógica da simulação in silico

**Arquivo principal:** `src/pages/EnsaioInSilico/EnsaioInSilico.tsx`

### Estado do componente

| Estado | Tipo | Função |
|---|---|---|
| `appliedTreatments` | `SimulationTreatment[]` | Lista de tratamentos aplicados ao boneco |
| `isDragOver` | `boolean` | Feedback visual da zona de arrasto |
| `message` | `string` | Texto de feedback abaixo da zona de soltar |
| `recalculating` | `boolean` | Ativa animação de "Recalculando..." por 520ms |
| `summary` | `SimulationSummary` | Resultado calculado via `useMemo` |
| `appliedIds` | `string[]` | IDs já aplicados, passados para `SimulationToolbox` desabilitar duplicatas |

### Funções utilitárias internas

#### `clamp(value, min, max)`
Limita um número dentro de um intervalo. Usado para manter `toxicidade` e `chanceResposta` na escala 0–100.

#### `getRiskByToxicity(toxicidade)`
```
toxicidade ≥ 68 → 'alto'
toxicidade ≥ 38 → 'médio'
else            → 'baixo'
```

#### `getCancerProfile(paciente?)`
Lê os campos `diagnóstico` e `protocolo` do paciente e detecta o perfil tumoral por palavras-chave:
```
"cpnpc" | "pulmão" | "pulmonar" | "pembrolizumabe" | "carboplatina" → 'cpnpc'
"melanoma" | "dabrafenibe" | "nivolumabe" (sozinho)                  → 'melanoma'
"renal" | "cabozantinibe" | "ipilimumabe"                            → 'renal'
sem correspondência                                                  → 'todos'
```

#### `buildSummary(appliedTreatments, paciente, perfilTumoral)`
O motor principal da simulação. Chamado dentro de `useMemo` — recalcula sempre que `appliedTreatments` muda.

**Cálculo de `chanceResposta` (0–94%):**
```
base = 48
+ soma de treatment.impactoResposta para cada tratamento aplicado
- paciente.scoreRisco * 2.5
→ clamp(resultado, 18, 94)
```

**Cálculo de `toxicidade` (0–96):**
```
base = 22
+ soma de treatment.impactoRisco para cada tratamento aplicado
+ se scoreRisco > 7: +8
→ clamp(resultado, 8, 96)
```
*Tratamentos com `impactoRisco` negativo (corticoide, hidratação etc.) reduzem a toxicidade.*

**Cálculo de `tumor90d` (4 pontos para o gráfico):**
```
ponto[0] = 100 (hoje — baseline)
ponto[1] = 100 - (chanceResposta * 0.3) + (toxicidade * 0.1)
ponto[2] = 100 - (chanceResposta * 0.55) + (toxicidade * 0.15)
ponto[3] = 100 - (chanceResposta * 0.75) + (toxicidade * 0.2)
cada ponto: clamp(0, 100)
```

**Cálculo de `benefício`:**
```
benefício = chanceResposta - (toxicidade * 0.4)
→ clamp(benefício, 5, 95)
```

**Textos gerados (`previsão`, `alerta`, `recomendacao`):**
Condicionais baseados em `risco` (alto/médio/baixo) e `perfilTumoral`. São textos clínicos simulados exibidos nos cartões de resultado e no relatório PDF.

**Interação entre tratamentos:**
```
temTerapiaAlvo = algum tratamento com 'EGFR' ou 'BRAF' na descrição
temImunoterapia = algum tratamento com 'Anti-' na descrição
temAltoRisco = algum tratamento com risco === 'alto'

se temTerapiaAlvo && temImunoterapia → 'Alta'
se temAltoRisco || tratamentos.length ≥ 3 → 'Moderada'
else → 'Baixa'
```

### Drag-and-drop (HTML5 nativo)

O sistema usa a API nativa de Drag-and-Drop do HTML5 — sem biblioteca externa.

**Fluxo:**
1. `TreatmentCard` define `draggable={true}` e registra o ID no `onDragStart`:
   ```ts
   event.dataTransfer.setData('application/gemeo-treatment', treatment.id)
   ```
2. `VirtualPatient` aceita o drop na zona central:
   ```ts
   onDrop: (event) => {
     const id = event.dataTransfer.getData('application/gemeo-treatment')
     // localiza o tratamento e o adiciona
   }
   ```
3. No mobile, o clique em `TreatmentCard` chama `onApply` diretamente (não usa drag).

### Geração do relatório PDF

`SimulationResults` tem estado `relatorioVisivel`. Ao clicar "Gerar relatório detalhado":
1. `relatorioVisivel` vira `true` — renderiza o elemento `#simulation-print-report`
2. "Exportar PDF" chama `window.print()` após 80ms (tempo para o DOM atualizar)
3. O arquivo `global.css` tem regras `@média print` que ocultam a UI e exibem apenas o relatório

---

## 11. Motor de decisão clínica

**Arquivo:** `src/utils/clinicalDecisionSupport.ts`

Exporta uma função pública: `getClinicalReview(paciente) → ClinicalReview`

É consumida por:
- `ClinicalReviewPanel` — exibe checklist, flags e pendências
- `Dashboard` — conta `flagsCriticas` e `pacientesComPendencia` nos KPIs

### Funções internas

#### `hasMetric(paciente, name)`
Verifica se um biomarcador existe no painel do paciente. Usado para detectar dados presentes.

#### `getCancerProfile(paciente)`
Detecta o perfil tumoral pelo texto de `diagnóstico` e `protocolo` (mesma lógica de `EnsaioInSilico`).

#### `getRequiredData(profile)`
Retorna a lista de dados necessários para simulação segura, combinando dados comuns (NLR, LDH, etc.) com dados específicos do perfil (EGFR para CPNPC, BRAF para Melanoma, Creatinina para Renal).

#### `getMissingData(paciente, profile)`
Compara os dados disponíveis no mock com os dados necessários. Retorna a lista de pendências.

#### `getSafetyFlags(paciente)`
Gera sinalizadores de segurança baseados nas métricas atuais do paciente:
- NLR > 4 → flag crítica
- ALT/AST acima da referência → flag crítica ou atenção
- scoreRisco > 7 → flag de risco elevado
- Hb baixa → flag de atenção
- LDH elevado → flag de atenção

#### `getEvidence(profile)`
Retorna links para referências científicas (NCI PDQ, iRECIST) por perfil tumoral. Exibidos como links no `ClinicalReviewPanel`.

---

## 12. Sistema de CSS

### Filosofia

- **Um único arquivo global:** `src/styles/global.css` carregado em `main.tsx`. Contém todas as classes utilitárias compartilhadas entre páginas.
- **CSS por componente:** cada componente e página tem seu `.css` importado apenas por ele. Sem CSS Modules ou Tailwind.
- **Metodologia BEM em português:** `.bloco__elemento--modificador`.
- **Sem variáveis CSS externas:** cores e tamanhos definidos diretamente ou com variáveis CSS nativas (`:root`).

### Classes utilitárias em `global.css`

#### Layout de página
```css
.página                  → wrapper principal de cada página
.pagina__cabecalho       → cabeçalho com título e barra de ferramentas
.pagina__rotulo-superior → rótulo pequeno acima do título
.pagina__titulo          → título h1 da página
.pagina__descricao       → subtítulo descritivo
```

#### Grade de seções
```css
.grade-secoes    → grid de colunas flexível
.coluna-4        → ocupa 4/12 colunas
.coluna-5        → ocupa 5/12 colunas
.coluna-6        → ocupa 6/12 colunas
.coluna-7        → ocupa 7/12 colunas
.coluna-8        → ocupa 8/12 colunas
.coluna-12       → ocupa 12/12 colunas (largura total)
```

#### Formulários
```css
.barra-ferramentas    → linha horizontal de botões/controles
.grade-formulario     → grid de campos de formulário
.ações-formulario     → rodapé com botões de ação do formulário
```

#### Compartilhadas por múltiplas páginas
```css
.linha-tempo          → container da linha do tempo clínica
.linha-tempo__item    → evento individual com ponto e texto
.grade-metricas       → grid de MetricCard
.alerta-paciente      → card de alerta interno com borda colorida
.tela-carregamento    → tela de loading/erro
.opaco                → texto com opacidade reduzida (links secundários)
```

### Nomenclatura BEM em português

| Inglês (antigo) | Português (atual) |
|---|---|
| `.page` | `.página` |
| `.card` | `.cartao` |
| `.button` | `.botao` |
| `.badge` | `.emblema` |
| `.input` | `.campo` |
| `.modal` | `.janela-modal` |
| `.navbar` | `.barra-navegacao` |
| `.sidebar` | `.barra-lateral` |
| `.table` | `.tabela-dados` |
| `.tabs` | `.lista-abas` |
| `.patient-card` | `.cartao-paciente` |
| `.digital-twin` | `.gemeo-digital` |

### Temas e responsividade

O projeto usa média queries no CSS global e nos arquivos de componente para adaptar o layout em telas menores. A simulação in silico em particular tem breakpoints que reorganizam as 3 colunas verticalmente em mobile.

---

## 13. Fluxo de dados de ponta a ponta

### Exemplo: abrir a simulação do Carlos (id 2041)

```
1. Usuário clica "Simular" em DetalhesPaciente
   → navigate('/pacientes/2041/simulação')

2. React Router renderiza <Simulação /> → que renderiza <EnsaioInSilico />

3. EnsaioInSilico lê o :id via useParams()
   → const paciente = getPacienteById('2041')
   → paciente = mockPacientes[0] (Carlos H. M.)

4. getCancerProfile(paciente) lê paciente.diagnóstico ('CPNPC III-B')
   → retorna 'cpnpc'

5. mockTratamentosSimulacao.filter(t => t.perfis.includes('cpnpc'))
   → filtra 6-8 tratamentos específicos para CPNPC

6. SimulationToolbox exibe esses tratamentos

7. Usuário arrasta "Pembrolizumabe" para o VirtualPatient
   → onDrop lê dataTransfer → adiciona ao appliedTreatments

8. useMemo recalcula buildSummary(appliedTreatments, paciente, 'cpnpc')
   → chanceResposta = clamp(48 + 22 - 8.7*2.5, 18, 94) = clamp(48.25, 18, 94) ≈ 48
   → toxicidade = clamp(22 + 14, 8, 96) = 36
   → risco = getRiskByToxicity(36) = 'baixo'
   → tumor90d = [100, 85, 73, 64] (aproximado)

9. SimulationResults exibe os resultados em tempo real
```

### Hierarquia de dependências de dados

```
mockPacientes.ts
  └─ getPacienteById()
       ├─ Dashboard.tsx        (todos os pacientes para KPIs)
       ├─ Pacientes.tsx        (filtragem por busca/status)
       ├─ DetalhesPaciente.tsx (perfil completo)
       ├─ EnsaioInSilico.tsx   (dados para simulação)
       └─ TomadaDecisao.tsx    (nome para exibição)

mockTratamentosSimulacao.ts
  └─ EnsaioInSilico.tsx
       └─ SimulationToolbox
            └─ TreatmentCard

clinicalDecisionSupport.ts (getClinicalReview)
  ├─ Dashboard.tsx       (KPIs de flags e pendências)
  └─ ClinicalReviewPanel (exibição detalhada)
```

---

## 14. Como adicionar novas funcionalidades

### Novo paciente mockado

1. Adicione um objeto no array em `src/data/mockPacientes.ts` seguindo o tipo `Paciente`.
2. Defina um `id` único (string numérica, ex: `'2089'`).
3. Escolha um `scoreRisco` entre 0–10 e um `status` ('crítico', 'atenção' ou 'estável').
4. Acesse em `/pacientes/2089` automaticamente (sem mais configuração).

### Nova tela

1. Crie `src/pages/NomePagina/NomePagina.tsx` e `NomePagina.css`.
2. Adicione a importação e a rota em `src/routes/AppRoutes.tsx`.
3. Use `<MainLayout>` para ter Navbar automática:
   ```tsx
   export function NomePagina() {
     return (
       <MainLayout>
         <div className="página">
           <header className="pagina__cabecalho">...</header>
         </div>
       </MainLayout>
     );
   }
   ```

### Novo tratamento de simulação

1. Adicione um objeto no array em `src/data/mockTratamentosSimulacao.ts`.
2. Defina `impactoResposta` (positivo = melhora resposta) e `impactoRisco` (positivo = mais toxicidade, negativo = menos).
3. Escolha `perfis` para restringir por tipo de câncer (`'cpnpc'`, `'melanoma'`, `'renal'` ou `'todos'`).
4. O tratamento aparece automaticamente na `SimulationToolbox` para os pacientes correspondentes.

### Novo componente

1. Crie `src/components/NomeComponente/NomeComponente.tsx` e `NomeComponente.css`.
2. Defina o tipo de props com `type PropsNomeComponente = { ... }`.
3. Importe o CSS dentro do arquivo `.tsx`.
4. Exporte a função com nome igual ao arquivo.

### Conectar a um backend real (futura integração)

Os arquivos `src/data/mock*.ts` são os únicos pontos que precisam ser substituídos. Cada um pode ser trocado por uma chamada de API com `useEffect` + `useState` (ou React Query). Os tipos em `src/types/` já definem o contrato esperado.

Exemplo de como ficaria `mockPacientes.ts` com API real:
```ts
// antes:
export const mockPacientes: Paciente[] = [ ... ]
export const getPacienteById = (id) => mockPacientes.find(...)

// depois:
export async function fetchPacientes(): Promise<Paciente[]> {
  const res = await fetch('/api/pacientes')
  return res.json()
}
export async function fetchPacienteById(id: string): Promise<Paciente> {
  const res = await fetch(`/api/pacientes/${id}`)
  return res.json()
}
```

---

## 15. Limitações e avisos do protótipo

| Limitação | Detalhe |
|---|---|
| **Sem backend** | Todos os dados são mockados localmente. Não há persistência entre sessões. |
| **Sem autenticação real** | O login redireciona para o dashboard com qualquer credencial. |
| **Sem upload real** | `FileUpload` exibe a interface, mas não processa arquivos. |
| **Simulação aproximada** | `buildSummary()` usa fórmulas lineares simplificadas, não modelos médicos validados. |
| **Dados clínicos fictícios** | Todos os pacientes, biomarcadores e resultados são simulados para fins de interface. |
| **PDF via `window.print()`** | A exportação usa impressão do navegador, não uma biblioteca de PDF dedicada. |
| **Drag-and-drop mobile** | A API HTML5 de drag não funciona em touch — o clique é o fallback para mobile. |

> **Aviso importante:** os resultados de simulação, biomarcadores, relatórios e recomendações do Gêmeo Digital são demonstrações de interface. Não devem ser usados para qualquer decisão clínica real.
