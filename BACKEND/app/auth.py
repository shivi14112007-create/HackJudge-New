"""FastAPI dependencies for authenticating organizers and scoping events."""
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from . import models
from .database import get_db
from .security import decode_access_token

# Using a real security scheme (instead of a plain Header param) is what
# makes Swagger UI show the padlock "Authorize" button at /docs -- click
# it once, paste the token, and it's attached to every request from then
# on instead of needing to be retyped per-endpoint.
bearer_scheme = HTTPBearer(auto_error=False)


def get_current_organizer(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> models.Organizer:
    """
    Reads the Bearer token, validates it, and returns the matching
    Organizer row. Raises 401 on any missing/invalid/expired token.
    """
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=401, detail="Missing or malformed Authorization header")

    organizer_id = decode_access_token(credentials.credentials)
    if organizer_id is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    organizer = db.query(models.Organizer).filter(models.Organizer.id == organizer_id).first()
    if organizer is None:
        raise HTTPException(status_code=401, detail="Organizer account no longer exists")

    return organizer


def get_owned_event(
    code: str,
    db: Session = Depends(get_db),
    organizer: models.Organizer = Depends(get_current_organizer),
) -> models.Event:
    """
    Looks up an event by its submission_code and ensures the current
    organizer actually owns it. This is the single choke point that
    guarantees organizer A can never see organizer B's projects.
    """
    event = db.query(models.Event).filter(models.Event.submission_code == code).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    if event.organizer_id != organizer.id:
        raise HTTPException(status_code=403, detail="You don't have access to this event")
    return event