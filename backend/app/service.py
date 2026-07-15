import hashlib
import json
from datetime import datetime

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from .models import Company, ExtractedAccount, ImportVersion
from .parser import ParsedBalance


def serialize_import(item: ImportVersion) -> dict:
    return {
        "id": item.id, "company": item.company.name, "document": item.company.document,
        "competence": item.competence, "version": item.version, "filename": item.filename,
        "active": item.is_active, "status": item.status, "revenue": item.revenue,
        "result": item.result, "warnings": json.loads(item.warnings_json),
        "errors": json.loads(item.errors_json), "account_count": len(item.accounts),
        "created_at": item.created_at,
    }


def persist_import(db: Session, parsed: ParsedBalance, filename: str, contents: bytes) -> ImportVersion:
    if not parsed.company or not parsed.competence:
        raise ValueError("Empresa e competência são obrigatórias para armazenar a importação.")
    company = None
    if parsed.document:
        company = db.scalar(select(Company).where(Company.document == parsed.document))
    if company is None:
        company = db.scalar(select(Company).where(func.lower(Company.name) == parsed.company.lower()))
    if company is None:
        company = Company(name=parsed.company, document=parsed.document)
        db.add(company)
        db.flush()
    db.execute(update(ImportVersion).where(ImportVersion.company_id == company.id, ImportVersion.competence == parsed.competence, ImportVersion.is_active.is_(True)).values(is_active=False))
    latest = db.scalar(select(func.max(ImportVersion.version)).where(ImportVersion.company_id == company.id, ImportVersion.competence == parsed.competence)) or 0
    item = ImportVersion(
        company_id=company.id, competence=parsed.competence, version=latest + 1,
        filename=filename, file_sha256=hashlib.sha256(contents).hexdigest(), is_active=True,
        status="error" if parsed.errors else "validated", revenue=parsed.revenue, result=parsed.result,
        warnings_json=json.dumps(parsed.warnings, ensure_ascii=False), errors_json=json.dumps(parsed.errors, ensure_ascii=False), raw_text=parsed.raw_text,
    )
    db.add(item)
    db.flush()
    for account in parsed.accounts:
        values = account.values + [None] * (5 - len(account.values))
        db.add(ExtractedAccount(import_id=item.id, code=account.code, name=account.name,
            previous_balance=values[0], debit=values[1], credit=values[2], period_movement=account.movement,
            ending_balance=values[4], source_line=account.source_line))
    db.commit()
    db.refresh(item)
    return item


def consolidate(db: Session, item: ImportVersion) -> ImportVersion:
    if item.status == "error":
        raise ValueError("Importação com erro não pode ser consolidada.")
    if not item.is_active:
        raise ValueError("Somente a versão ativa pode ser consolidada.")
    item.status = "consolidated"
    item.consolidated_at = datetime.utcnow()
    db.commit()
    db.refresh(item)
    return item

