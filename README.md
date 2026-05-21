# Gemeo Digital

Front-end do projeto **Gemeo Digital**, uma aplicacao React para apoio visual a decisao clinica em imunoterapia oncologica. O sistema simula um gemeo digital do paciente, organiza dados clinicos mockados, permite ensaios in silico de tratamentos e gera relatorios simulados para apoiar a analise da equipe.

> Este projeto e uma simulacao academica/prototipo de interface. Nao substitui avaliacao medica, prontuario completo, protocolos institucionais ou validacao por equipe assistencial.

## Principais recursos

- Home, login, cadastro e recuperacao de senha.
- Dashboard de triagem de risco.
- Listagem e busca de pacientes.
- Perfil do paciente com dados clinicos, metricas, sintomas, historico e exames.
- Tela de **Ensaio In Silico** com:
  - biblioteca terapeutica personalizada por tipo tumoral;
  - arrastar e soltar tratamentos no gemeo digital;
  - aplicacao por clique/toque para mobile;
  - resultados simulados de resposta, toxicidade, interacao e projecao tumoral;
  - relatorio detalhado em 3 paginas com exportacao para PDF.
- Alertas clinicos mockados.
- Consultas, exames, relatorios, profissionais e configuracoes.
- Revisao clinica visual com checklist, pendencias e avisos de seguranca.

## Tecnologias

- React
- TypeScript
- Vite
- React Router
- CSS puro
- Dados mockados locais

Nao utiliza backend, banco de dados, API real, Tailwind, Bootstrap, Material UI ou bibliotecas de UI prontas.

## Como testar localmente

1. Instale as dependencias:

```bash
npm install
```

2. Rode o servidor de desenvolvimento:

```bash
npm run dev
```

3. Abra no navegador:

```txt
http://127.0.0.1:5173
```

Se o Vite iniciar em outra porta, use a URL exibida no terminal.

## Rotas principais

```txt
/
/login
/cadastro
/recuperar-senha
/dashboard
/pacientes
/pacientes/novo
/pacientes/:id
/pacientes/:id/anamnese
/pacientes/:id/resultados
/pacientes/:id/historico
/pacientes/:id/exames
/pacientes/:id/simulacao
/pacientes/:id/tomada-decisao
/alertas
/triagens
/consultas
/exames
/relatorios
/profissionais
/configuracoes
```

Pacientes mockados uteis para teste:

```txt
/pacientes/2041
/pacientes/1987
/pacientes/2102
/pacientes/2067
```

Tela de simulacao:

```txt
/pacientes/2041/simulacao
```

## Como testar o relatorio PDF

1. Acesse uma rota de simulacao, por exemplo:

```txt
http://127.0.0.1:5173/pacientes/2041/simulacao
```

2. Arraste ou clique em um tratamento da biblioteca terapeutica.
3. Clique em **Gerar relatorio detalhado** para visualizar o relatorio.
4. Clique em **Exportar PDF**.
5. No dialogo de impressao do navegador, escolha **Salvar como PDF**.

## Build de producao

```bash
npm run build
```

Para visualizar o build:

```bash
npm run preview
```

## Estrutura do projeto

```txt
src/
  assets/
  components/
  data/
  layouts/
  pages/
  routes/
  styles/
  types/
  utils/
```

## Observacoes clinicas do prototipo

O projeto usa conceitos de apoio a decisao clinica, como biomarcadores, toxicidade, iRECIST, simulacao in silico e revisao de risco. Todos os resultados sao mockados e devem ser interpretados apenas como demonstracao de interface.
