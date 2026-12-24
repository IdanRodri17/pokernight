"""Fill the database with a demo table: python -m app.demo"""
from app.database import SessionLocal
from app.services.demo import create_demo


def main() -> None:
    with SessionLocal() as db:
        login = create_demo(db)
        db.commit()
    print(f"Log in with {login.email} and the password {login.password}")
    print("The first demo that is started after 24 hours deletes this one.")


if __name__ == "__main__":
    main()
