# Contar Brasil — Inteligência Gerencial

Fundação auditável para importar balancetes em PDF, versionar competências e preparar uma DRE estratégica. A fase 1 deliberadamente não inclui dashboards gerenciais completos.

## Regras contábeis implementadas

- Receita exclusivamente da conta `[208] RECEITA BRUTA`, usando o **movimento do período**.
- Resultado exclusivamente do quadro **Valores do Período**, campo **Lucro** ou **Prejuízo**.
- Toda conta extraída é armazenada junto da linha-fonte e dos valores contábeis.
- Nova importação da mesma empresa/competência desativa a versão anterior e cria uma nova versão ativa; nada é apagado.
- Importações com erro permanecem visíveis para correção, mas a API bloqueia a consolidação.
- Valores monetários usam `Decimal` no parser e `NUMERIC(18,2)` no banco.

## Arquitetura

```text
frontend/   React + TypeScript + Vite + Vitest
backend/    FastAPI + SQLAlchemy + Pytest + parser PDF
PostgreSQL  produção/Docker Compose
SQLite      desenvolvimento e testes locais
```

Fluxo: PDFs → extração textual → regras determinísticas → validação → versão imutável → consolidação. O texto bruto, hash SHA-256, contas, avisos e erros formam a trilha de auditoria.

## Iniciar com Docker

Pré-requisito: Docker Desktop.

```bash
docker compose up --build
```

- Aplicação: http://localhost:5173
- API e documentação: http://localhost:8000/docs
- Saúde da API: http://localhost:8000/health

Para encerrar: `docker compose down`. Para remover também o banco local: `docker compose down -v`.

## Iniciar sem Docker (SQLite)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload
```

Em outro terminal:

```bash
cd frontend
npm install
npm run dev
```

## Testes

```bash
make test
```

Ou separadamente: `cd backend && pytest -q` e `cd frontend && npm test`.

Os testes geram seis balancetes PDF controlados em memória, de janeiro a junho de 2026, e conferem exatamente os valores fornecidos. Também cobrem múltiplas versões para a mesma competência e o bloqueio de consolidação quando a conta 208 estiver ausente. Para homologação final, substitua/adicione os PDFs reais como fixtures de integração.

## API principal

- `POST /api/imports`: upload múltiplo no campo `files`.
- `GET /api/imports`: histórico completo; use `?active_only=true` para somente versões ativas.
- `POST /api/imports/{id}/consolidate`: consolida apenas uma versão ativa sem erros.

## Próximas evoluções sugeridas

1. Homologar layouts reais do Alterdata e adicionar fixtures anonimizadas.
2. OCR para PDFs digitalizados, mantendo a extração determinística como primeira opção.
3. Alembic e políticas de retenção/backup em produção.
4. Autenticação e perfis de acesso.
5. Regras de classificação da DRE e dashboards somente após a base estar homologada.
