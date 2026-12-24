from pymongo import MongoClient
from pymongo.errors import PyMongoError
from config import Config

_client = None
_database = None


def get_database():
    global _client, _database

    if _database is not None:
        return _database

    if not Config.MONGO_URI:
        raise RuntimeError(
            "MONGO_URI não está configurado."
        )

    _client = MongoClient(
        Config.MONGO_URI,
        serverSelectionTimeoutMS=10000,
        connectTimeoutMS=10000,
        retryWrites=True
    )

    _database = _client[Config.MONGO_DB_NAME]

    return _database


def test_connection():
    try:
        db = get_database()

        # Testar comunicação com o MongoDB
        db.command("ping")

        return {
            "success": True,
            "database": Config.MONGO_DB_NAME,
            "message": "Ligação ao MongoDB estabelecida."
        }

    except PyMongoError as error:
        return {
            "success": False,
            "message": str(error)
        }


def close_connection():
    global _client, _database

    if _client:
        _client.close()

    _client = None
    _database = None