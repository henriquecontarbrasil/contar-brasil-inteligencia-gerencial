import re
from dataclasses import dataclass, field
from decimal import Decimal, InvalidOperation
from io import BytesIO

from pypdf import PdfReader


MONEY = r"-?(?:R\$\s*)?[\d.]+,\d{2}[DC]?"
ACCOUNT_RE = re.compile(rf"^\s*\[(\d+)\]\s*(.+?)\s+({MONEY})(?:\s+({MONEY}))?(?:\s+({MONEY}))?(?:\s+({MONEY}))?(?:\s+({MONEY}))?\s*$", re.I)


def br_decimal(value: str | None) -> Decimal | None:
    if value is None:
        return None
    clean = value.upper().replace("R$", "").replace(".", "").replace(" ", "")
    sign = -1 if clean.endswith("D") or clean.startswith("-") else 1
    clean = clean.rstrip("DC").lstrip("-").replace(",", ".")
    try:
        return Decimal(clean) * sign
    except InvalidOperation:
        return None


@dataclass
class AccountData:
    code: str
    name: str
    values: list[Decimal | None]
    source_line: str

    @property
    def movement(self) -> Decimal | None:
        # Alterdata: saldo anterior, débitos, créditos, movimento, saldo atual.
        if len(self.values) >= 5 and self.values[3] is not None:
            return self.values[3]
        if len(self.values) >= 3 and self.values[1] is not None and self.values[2] is not None:
            return abs(self.values[2] - self.values[1])
        return None


@dataclass
class ParsedBalance:
    company: str | None = None
    document: str | None = None
    competence: str | None = None
    revenue: Decimal | None = None
    result: Decimal | None = None
    accounts: list[AccountData] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)
    raw_text: str = ""


def extract_text(pdf_bytes: bytes) -> str:
    reader = PdfReader(BytesIO(pdf_bytes))
    return "\n".join((page.extract_text() or "") for page in reader.pages)


def parse_balance_text(text: str) -> ParsedBalance:
    parsed = ParsedBalance(raw_text=text)
    company_match = re.search(r"(?:Empresa|Raz[aã]o Social)\s*[:\-]\s*(.+)", text, re.I)
    if company_match:
        parsed.company = company_match.group(1).strip().splitlines()[0]
    doc_match = re.search(r"(?:CNPJ)\s*[:\-]?\s*([\d./-]{14,18})", text, re.I)
    if doc_match:
        parsed.document = re.sub(r"\D", "", doc_match.group(1))
    period_match = re.search(r"(?:Per[ií]odo|Compet[eê]ncia)\s*[:\-]\s*(\d{2})/(\d{2})/(\d{4})\s*(?:a|-)\s*(\d{2})/(\d{2})/(\d{4})", text, re.I)
    if period_match:
        parsed.competence = f"{period_match.group(6)}-{period_match.group(5)}"
    else:
        competence_match = re.search(r"(?:Compet[eê]ncia)\s*[:\-]\s*(\d{2})/(\d{4})", text, re.I)
        if competence_match:
            parsed.competence = f"{competence_match.group(2)}-{competence_match.group(1)}"

    for line in text.splitlines():
        match = ACCOUNT_RE.match(line)
        if match:
            parsed.accounts.append(AccountData(match.group(1), match.group(2).strip(), [br_decimal(v) for v in match.groups()[2:] if v is not None], line))

    revenue_accounts = [a for a in parsed.accounts if a.code == "208" and re.search(r"RECEITA\s+BRUTA", a.name, re.I)]
    if len(revenue_accounts) == 1:
        parsed.revenue = abs(revenue_accounts[0].movement) if revenue_accounts[0].movement is not None else None
    elif not revenue_accounts:
        parsed.errors.append("Conta [208] RECEITA BRUTA não encontrada.")
    else:
        parsed.errors.append("Mais de uma conta [208] RECEITA BRUTA foi encontrada.")

    section = re.search(r"Valores\s+do\s+Per[ií]odo(?P<body>[\s\S]{0,1200})", text, re.I)
    if section:
        result_match = re.search(rf"\b(Lucro|Preju[ií]zo)\b\s*[:\-]?\s*({MONEY})", section.group("body"), re.I)
        if result_match:
            amount = abs(br_decimal(result_match.group(2)) or Decimal("0"))
            parsed.result = -amount if result_match.group(1).lower().startswith("preju") else amount
    if parsed.result is None:
        parsed.errors.append("Resultado não encontrado no quadro “Valores do Período”.")
    if not parsed.company:
        parsed.errors.append("Empresa não identificada.")
    if not parsed.competence:
        parsed.errors.append("Competência não identificada.")
    if not parsed.document:
        parsed.warnings.append("CNPJ não identificado; a empresa será vinculada pelo nome.")
    if not parsed.accounts:
        parsed.errors.append("Nenhuma conta contábil foi extraída.")
    return parsed


def parse_balance_pdf(pdf_bytes: bytes) -> ParsedBalance:
    return parse_balance_text(extract_text(pdf_bytes))

