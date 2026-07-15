import os
os.environ["DATABASE_URL"] = "sqlite:///./test_contar_brasil.db"

import pytest
from fastapi.testclient import TestClient
from reportlab.pdfgen import canvas
from io import BytesIO

from app.database import Base, engine
from app.main import app


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)


@pytest.fixture
def client():
    return TestClient(app)


def make_pdf(month: int, revenue: str, result: str, include_revenue: bool = True) -> bytes:
    out = BytesIO(); c = canvas.Canvas(out)
    lines = ["Empresa: CONTAR BRASIL LTDA", "CNPJ: 12.345.678/0001-90", f"Competência: {month:02d}/2026"]
    if include_revenue:
        lines.append(f"[208] RECEITA BRUTA 0,00 0,00 {revenue} {revenue} {revenue}")
    lines += ["[519] Mensalidade Alterdata 0,00 1.867,19 0,00 1.867,19 1.867,19D",
              "Valores do Período", f"{'Prejuízo' if result.startswith('-') else 'Lucro'}: {result.lstrip('-')}"]
    y = 800
    for line in lines: c.drawString(50, y, line); y -= 24
    c.save(); return out.getvalue()
