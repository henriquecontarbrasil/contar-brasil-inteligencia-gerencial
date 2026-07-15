import pytest
from .conftest import make_pdf


CASES = [(1,"179.499,76","16.087,15"),(2,"179.762,02","-577,05"),(3,"6.153,60","-8.686,03"),(4,"187.485,36","4.064,99"),(5,"211.545,01","38.008,56"),(6,"181.802,84","-12.054,49")]


@pytest.mark.parametrize("month,revenue,result", CASES)
def test_expected_monthly_values(client, month, revenue, result):
    response = client.post("/api/imports", files=[("files", (f"2026-{month:02d}.pdf", make_pdf(month,revenue,result), "application/pdf"))])
    assert response.status_code == 201, response.text
    item = response.json()["imports"][0]
    assert float(item["revenue"]) == float(revenue.replace(".","").replace(",","."))
    assert float(item["result"]) == float(result.replace(".","").replace(",","."))
    assert item["status"] == "validated" and item["account_count"] == 2


def test_same_company_competence_creates_audit_version(client):
    first = client.post("/api/imports", files=[("files", ("jan-v1.pdf", make_pdf(1,*CASES[0][1:]), "application/pdf"))]).json()["imports"][0]
    second = client.post("/api/imports", files=[("files", ("jan-v2.pdf", make_pdf(1,"180.000,00","17.000,00"), "application/pdf"))]).json()["imports"][0]
    history = client.get("/api/imports").json()
    assert first["version"] == 1 and second["version"] == 2
    assert sum(item["active"] for item in history) == 1
    assert next(item for item in history if item["version"] == 1)["active"] is False


def test_invalid_import_cannot_be_consolidated(client):
    pdf = make_pdf(1,*CASES[0][1:], include_revenue=False)
    response = client.post("/api/imports", files=[("files", ("invalid.pdf", pdf, "application/pdf"))])
    assert response.status_code == 201
    item = response.json()["imports"][0]
    assert item["status"] == "error"
    assert client.post(f"/api/imports/{item['id']}/consolidate").status_code == 409
