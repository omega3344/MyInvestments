
from database import get_database
from werkzeug.security import check_password_hash

email = input("Email: ").strip().lower()
password = input("Password (temporariamente visível): ")

db = get_database()

print("\n--- DIAGNÓSTICO DE AUTENTICAÇÃO ---")
print("Base de dados:", db.name)

user = db.users.find_one({"email": email})

if not user:
    print("UTILIZADOR: NÃO ENCONTRADO")

else:
    print("UTILIZADOR: ENCONTRADO")
    print("ID:", str(user["_id"]))
    print("Email:", user.get("email"))
    print("Ativo:", user.get("is_active"))
    print("Hash existente:", bool(user.get("password_hash")))

    if user.get("password_hash"):
        result = check_password_hash(
            user["password_hash"],
            password
        )
        print("Password corresponde ao hash:", result)

print("\n--- FIM DO DIAGNÓSTICO ---")
