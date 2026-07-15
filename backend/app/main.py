from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .config import settings
from .database import Base, engine, get_db
from .models import ImportVersion
from .parser import parse_balance_pdf
from .schemas import BatchImportResponse, ImportResponse
from .service import consolidate, persist_import, serialize_import

Base.metadata.create_all(bind=engine)
app = FastAPI(title=settings.app_name, version="0.1.0")
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origin_list, allow_methods=["*"], allow_headers=["*"])


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/api/imports", response_model=BatchImportResponse, status_code=201)
async def upload_balances(files: list[UploadFile] = File(...), db: Session = Depends(get_db)):
    imported = []
    for file in files:
        if file.content_type != "application/pdf" and not file.filename.lower().endswith(".pdf"):
            raise HTTPException(415, f"{file.filename}: somente arquivos PDF são aceitos.")
        contents = await file.read()
        try:
            parsed = parse_balance_pdf(contents)
            if not parsed.company or not parsed.competence:
                raise ValueError("Não foi possível identificar empresa e competência.")
            item = persist_import(db, parsed, file.filename, contents)
            imported.append(serialize_import(item))
        except Exception as exc:
            db.rollback()
            raise HTTPException(422, f"{file.filename}: {exc}") from exc
    return {"imports": imported}


@app.get("/api/imports", response_model=list[ImportResponse])
def list_imports(active_only: bool = False, db: Session = Depends(get_db)):
    stmt = select(ImportVersion).options(selectinload(ImportVersion.company), selectinload(ImportVersion.accounts)).order_by(ImportVersion.created_at.desc())
    if active_only:
        stmt = stmt.where(ImportVersion.is_active.is_(True))
    return [serialize_import(item) for item in db.scalars(stmt).all()]


@app.post("/api/imports/{import_id}/consolidate", response_model=ImportResponse)
def consolidate_import(import_id: int, db: Session = Depends(get_db)):
    item = db.scalar(select(ImportVersion).options(selectinload(ImportVersion.company), selectinload(ImportVersion.accounts)).where(ImportVersion.id == import_id))
    if not item:
        raise HTTPException(404, "Importação não encontrada.")
    try:
        return serialize_import(consolidate(db, item))
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

