
import json
import urllib.request
import urllib.error
from getpass import getpass

email = input("Email: ").strip()
password = input("Introduz a password: ")

url = "http://127.0.0.1:5000/api/auth/login"

payload = json.dumps({
    "email": email,
    "password": password
}).encode("utf-8")

request = urllib.request.Request(
    url,
    data=payload,
    headers={"Content-Type": "application/json"},
    method="POST"
)

try:
    with urllib.request.urlopen(request) as response:
        result = json.loads(response.read().decode("utf-8"))
        print("\nLogin bem-sucedido!")
        print("Utilizador:", result["user"])
        print("Token recebido:", bool(result.get("access_token")))

except urllib.error.HTTPError as error:
    print("\nErro HTTP:", error.code)
    print(error.read().decode("utf-8"))

except Exception as error:
    print("\nErro de ligação:", error)
