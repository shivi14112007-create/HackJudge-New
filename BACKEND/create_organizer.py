"""
create_organizer.py
====================
Creates an organizer account from the terminal, without going through the
network at all. Useful for your own first account, or any account you'd
rather not create by typing a password into a public API request.

    python create_organizer.py

Note: HackJudge is multi-organizer by design (see models.py) — any number
of organizers can also self-register over the network via
POST /api/organizer/register. Each organizer only ever sees their own
events/projects (enforced in auth.py's get_owned_event), so this isn't a
security concern; this script is just a convenience, not a gatekeeper.
"""
import getpass
import sys

sys.path.insert(0, ".")

from app.database import SessionLocal, engine, Base
from app import models
from app.security import hash_password

Base.metadata.create_all(bind=engine)


def main():
    db = SessionLocal()
    try:
        name = input("Organizer name: ").strip()
        email = input("Organizer email: ").strip()

        existing = db.query(models.Organizer).filter(models.Organizer.email == email).first()
        if existing:
            print(f"An organizer with email {email} already exists.")
            choice = input("Overwrite it? (y/N): ").strip().lower()
            if choice != "y":
                print("Aborted.")
                return
            db.delete(existing)
            db.commit()

        password = getpass.getpass("Organizer password: ").strip()

        organizer = models.Organizer(
            name=name,
            email=email,
            hashed_password=hash_password(password),
            is_demo=False,
        )
        db.add(organizer)
        db.commit()
        print(f"\nCreated organizer account for {email}.")
    finally:
        db.close()


if __name__ == "__main__":
    main()