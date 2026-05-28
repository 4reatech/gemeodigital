# Rodando o backend

## 1. Banco PostgreSQL

O backend espera PostgreSQL em:

```env
postgresql://gemeo_user:gemeo_pass@localhost:5432/gemeo_digital
```

Com Docker instalado:

```bash
cd backend
docker compose up -d
```

Sem Docker, instale PostgreSQL 15+, crie o banco `gemeo_digital` e use usuario/senha compatíveis com o `DATABASE_URL` do `.env`.

## 2. Preparar schema e dados

```bash
cd backend
npm install
npm run migrate
npm run seed
```

No Windows, voce tambem pode preparar tudo com:

```bat
setup-db.cmd
```

## 3. Subir API

```bash
npm start
```

Ou, no Windows:

```bat
run-api.cmd
```

Teste:

```bash
curl http://localhost:3000/health
```

Resposta esperada:

```json
{"data":{"ok":true}}
```

## 4. Login de teste

Depois do seed:

```json
{
  "email": "medico@gemeodigital.local",
  "password": "Senha123!"
}
```
