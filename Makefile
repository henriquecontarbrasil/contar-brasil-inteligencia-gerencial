.PHONY: up down test test-backend test-frontend
up:
	docker compose up --build
down:
	docker compose down
test: test-backend test-frontend
test-backend:
	cd backend && pytest -q
test-frontend:
	cd frontend && npm test
