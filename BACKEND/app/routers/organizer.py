from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..security import hash_password, verify_password, create_access_token
from ..auth import get_current_organizer

router = APIRouter(prefix="/api/organizer", tags=["organizer"])


@router.post("/register", response_model=schemas.AuthResponse, status_code=201)
def register_organizer(payload: schemas.OrganizerRegisterRequest, db: Session = Depends(get_db)):
    """
    Any number of organizers can register -- there's no cap. Each one
    gets their own isolated set of events/projects; nothing here grants
    access to anyone else's data.
    """
    existing = db.query(models.Organizer).filter(models.Organizer.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists")

    organizer = models.Organizer(
        name=payload.name,
        email=payload.email,
        hashed_password=hash_password(payload.password),
        is_demo=False,
    )
    db.add(organizer)
    db.commit()
    db.refresh(organizer)

    token = create_access_token(organizer.id)
    return schemas.AuthResponse(access_token=token, organizer=schemas.OrganizerOut.model_validate(organizer))


@router.post("/login", response_model=schemas.AuthResponse)
def login_organizer(payload: schemas.OrganizerLoginRequest, db: Session = Depends(get_db)):
    organizer = db.query(models.Organizer).filter(models.Organizer.email == payload.email).first()
    if organizer is None or not verify_password(payload.password, organizer.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_access_token(organizer.id)
    return schemas.AuthResponse(access_token=token, organizer=schemas.OrganizerOut.model_validate(organizer))


@router.get("/me", response_model=schemas.OrganizerOut)
def get_me(organizer: models.Organizer = Depends(get_current_organizer)):
    return schemas.OrganizerOut.model_validate(organizer)


@router.patch("/me", response_model=schemas.OrganizerOut)
def update_me(
    payload: schemas.OrganizerUpdateRequest,
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    """Lets an organizer update their display name and/or email from
    the Settings page. Email uniqueness is re-checked here since it's
    also the login identifier."""
    if payload.name and payload.name.strip():
        organizer.name = payload.name.strip()
    if payload.email:
        existing = (
            db.query(models.Organizer)
            .filter(models.Organizer.email == payload.email, models.Organizer.id != organizer.id)
            .first()
        )
        if existing:
            raise HTTPException(status_code=409, detail="That email is already in use")
        organizer.email = payload.email

    db.commit()
    db.refresh(organizer)
    return schemas.OrganizerOut.model_validate(organizer)


@router.post("/password")
def change_password(
    payload: schemas.PasswordChangeRequest,
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
):
    if not verify_password(payload.current_password, organizer.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")

    organizer.hashed_password = hash_password(payload.new_password)
    db.commit()
    return {"ok": True}