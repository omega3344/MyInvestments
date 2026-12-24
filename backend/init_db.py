
from database import get_database

db = get_database()

collections = [
    "users",
    "institutions",
    "assets",
    "transactions",
    "income",
    "quotes",
    "fx_rates",
    "portfolio_snapshots",
    "audit_logs"
]

existing = db.list_collection_names()

for name in collections:
    if name not in existing:
        db.create_collection(name)
        print(f"Coleção criada: {name}")
    else:
        print(f"Coleção existente: {name}")


# Índices para utilizadores
db.users.create_index("email", unique=True)

# Índices para instituições
db.institutions.create_index(
    [("user_id", 1), ("name", 1)],
    unique=True
)

# Índices para ativos
db.assets.create_index(
    [("user_id", 1), ("symbol", 1)]
)

# Índices para operações
db.transactions.create_index(
    [("user_id", 1), ("transaction_date", -1)]
)

db.transactions.create_index(
    [("user_id", 1), ("asset_id", 1)]
)

# Índices para rendimentos
db.income.create_index(
    [("user_id", 1), ("payment_date", -1)]
)

# Índices para cotações
db.quotes.create_index(
    [("asset_id", 1), ("timestamp", -1)]
)

# Índices para câmbio
db.fx_rates.create_index(
    [("base_currency", 1), ("quote_currency", 1), ("date", -1)]
)

# Histórico da carteira
db.portfolio_snapshots.create_index(
    [("user_id", 1), ("date", -1)]
)

# Auditoria
db.audit_logs.create_index(
    [("user_id", 1), ("created_at", -1)]
)

print("\nEstrutura My Investments criada com sucesso!")
