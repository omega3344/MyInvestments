
from database import get_database
from werkzeug.security import generate_password_hash
from datetime import datetime, timezone

EMAIL = "omega3344@gmail.com"

print("A iniciar reposição de password...")

password = input("Nova password: ")
confirmation = input("Confirma a password: ")

if len(password) < 12:
    print("ERRO: A password deve ter pelo menos 12 caracteres.")
    raise SystemExit

if password != confirmation:
    print("ERRO: As passwords não coincidem.")
    raise SystemExit

try:
    db = get_database()

    user = db.users.find_one({"email": EMAIL})

    if not user:
        print("ERRO: Administrador não encontrado.")
        raise SystemExit

    new_hash = generate_password_hash(
        password,
        method="scrypt"
    )

    result = db.users.update_one(
        {"_id": user["_id"]},
        {
            "$set": {
                "password_hash": new_hash,
                "updated_at": datetime.now(timezone.utc),
                "password_changed_at": datetime.now(timezone.utc)
            }
        }
    )

    if result.matched_count == 1:
        print("\nPASSWORD ATUALIZADA COM SUCESSO!")
        print("Email:", EMAIL)
        print("ID:", str(user["_id"]))
    else:
        print("ERRO: Não foi possível atualizar o utilizador.")

except Exception as error:
    print("\nERRO:", repr(error))

