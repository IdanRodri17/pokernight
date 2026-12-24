"""Fill the database with a demo table: python -m app.demo"""
from getpass import getpass

from app.database import SessionLocal
from app.services.demo import create_demo


def main() -> None:
    password = getpass("Choose a password for the demo account: ")
    if not password:
        raise SystemExit("It needs a password, or nobody could log in.")
    with SessionLocal() as db:
        visitor = create_demo(db, password)
        db.commit()
        print(f"Log in with {visitor.email} and that password.")
    print("The first demo that is started after 24 hours deletes this one.")


if __name__ == "__main__":
    main()
