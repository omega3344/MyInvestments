
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from database import get_database
from bson import ObjectId
from datetime import datetime, timezone
from functools import wraps

assets_bp = Blueprint("assets", __name__)

ASSET_TYPES = [
    "ETF",
    "Stock",
    "Fund",
    "Bond",
    "Savings",
    "Crowdfunding",
    "P2P",
    "Crypto",
    "Other"
]

CURRENCIES = ["EUR", "USD", "GBP", "CHF", "JPY", "Other"]


def write_permission_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if get_jwt().get("role") not in ["admin", "editor"]:
            return jsonify({
                "message": "Sem permissões para esta operação"
            }), 403
        return fn(*args, **kwargs)
    return wrapper


def serialize_asset(asset):
    return {
        "id": str(asset["_id"]),
        "name": asset["name"],
        "symbol": asset.get("symbol", ""),
        "isin": asset.get("isin", ""),
        "type": asset["type"],
        "currency": asset["currency"],
        "exchange": asset.get("exchange", ""),
        "country": asset.get("country", ""),
        "quote_source": asset.get("quote_source", "manual"),
        "website": asset.get("website", ""),
        "notes": asset.get("notes", ""),
        "created_at": asset["created_at"].isoformat()
    }


def validate_asset(data):
    name = str(data.get("name", "")).strip()
    asset_type = str(data.get("type", "")).strip()
    currency = str(data.get("currency", "EUR")).strip().upper()

    if not name:
        return None, "O nome do ativo é obrigatório"

    if asset_type not in ASSET_TYPES:
        return None, "Tipo de ativo inválido"

    if currency not in CURRENCIES:
        return None, "Moeda inválida"

    asset = {
        "name": name,
        "symbol": str(data.get("symbol", "")).strip().upper(),
        "isin": str(data.get("isin", "")).strip().upper(),
        "type": asset_type,
        "currency": currency,
        "exchange": str(data.get("exchange", "")).strip(),
        "country": str(data.get("country", "")).strip(),
        "quote_source": str(data.get("quote_source", "manual")).strip(),
        "website": str(data.get("website", "")).strip(),
        "notes": str(data.get("notes", "")).strip()
    }

    if asset["isin"] and len(asset["isin"]) != 12:
        return None, "O ISIN deve ter 12 caracteres"

    if asset["website"] and not asset["website"].startswith(
        ("https://", "http://")
    ):
        return None, "O website deve começar por http:// ou https://"

    if asset["quote_source"] not in ["manual", "crawler"]:
        return None, "Fonte de cotação inválida"

    return asset, None


def duplicate_asset(db, user_id, asset, exclude_id=None):
    query = {"user_id": user_id}

    identifiers = []
    if asset["isin"]:
        identifiers.append({"isin": asset["isin"]})
    if asset["symbol"]:
        identifiers.append({"symbol": asset["symbol"]})

    if not identifiers:
        return False

    query["$or"] = identifiers

    if exclude_id:
        query["_id"] = {"$ne": exclude_id}

    return db.assets.find_one(query) is not None


@assets_bp.route("", methods=["GET"])
@jwt_required()
def list_assets():
    db = get_database()
    user_id = get_jwt_identity()

    asset_type = request.args.get("type")
    search = request.args.get("search", "").strip()

    query = {"user_id": user_id}

    if asset_type:
        if asset_type not in ASSET_TYPES:
            return jsonify({"message": "Tipo inválido"}), 400
        query["type"] = asset_type

    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"symbol": {"$regex": search, "$options": "i"}},
            {"isin": {"$regex": search, "$options": "i"}}
        ]

    assets = db.assets.find(query).sort("name", 1)

    return jsonify([
        serialize_asset(asset) for asset in assets
    ]), 200


@assets_bp.route("", methods=["POST"])
@jwt_required()
@write_permission_required
def create_asset():
    data = request.get_json(silent=True) or {}
    asset, error = validate_asset(data)

    if error:
        return jsonify({"message": error}), 400

    db = get_database()
    user_id = get_jwt_identity()

    if duplicate_asset(db, user_id, asset):
        return jsonify({
            "message": "Já existe um ativo com este símbolo ou ISIN"
        }), 409

    now = datetime.now(timezone.utc)

    document = {
        **asset,
        "user_id": user_id,
        "created_at": now,
        "updated_at": now
    }

    result = db.assets.insert_one(document)
    document["_id"] = result.inserted_id

    return jsonify({
        "message": "Ativo criado com sucesso",
        "asset": serialize_asset(document)
    }), 201


@assets_bp.route("/<asset_id>", methods=["PUT"])
@jwt_required()
@write_permission_required
def update_asset(asset_id):
    if not ObjectId.is_valid(asset_id):
        return jsonify({"message": "ID inválido"}), 400

    data = request.get_json(silent=True) or {}
    asset, error = validate_asset(data)

    if error:
        return jsonify({"message": error}), 400

    db = get_database()
    user_id = get_jwt_identity()
    object_id = ObjectId(asset_id)

    existing = db.assets.find_one({
        "_id": object_id,
        "user_id": user_id
    })

    if not existing:
        return jsonify({"message": "Ativo não encontrado"}), 404

    if duplicate_asset(db, user_id, asset, object_id):
        return jsonify({
            "message": "Já existe outro ativo com este símbolo ou ISIN"
        }), 409

    asset["updated_at"] = datetime.now(timezone.utc)

    db.assets.update_one(
        {"_id": object_id, "user_id": user_id},
        {"$set": asset}
    )

    return jsonify({
        "message": "Ativo atualizado com sucesso"
    }), 200


@assets_bp.route("/<asset_id>", methods=["DELETE"])
@jwt_required()
@write_permission_required
def delete_asset(asset_id):
    if not ObjectId.is_valid(asset_id):
        return jsonify({"message": "ID inválido"}), 400

    db = get_database()
    user_id = get_jwt_identity()
    object_id = ObjectId(asset_id)

    asset = db.assets.find_one({
        "_id": object_id,
        "user_id": user_id
    })

    if not asset:
        return jsonify({"message": "Ativo não encontrado"}), 404

    if db.transactions.find_one({
        "user_id": user_id,
        "asset_id": asset_id
    }):
        return jsonify({
            "message": "Não é possível eliminar um ativo com operações associadas"
        }), 409

    db.assets.delete_one({
        "_id": object_id,
        "user_id": user_id
    })

    return jsonify({
        "message": "Ativo eliminado com sucesso"
    }), 200
