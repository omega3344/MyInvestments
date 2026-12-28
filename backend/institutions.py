
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from database import get_database
from bson import ObjectId
from pymongo.errors import DuplicateKeyError
from datetime import datetime, timezone
from flask_jwt_extended import get_jwt
from functools import wraps


def write_permission_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        role = get_jwt().get("role")

        if role not in ["admin", "editor"]:
            return jsonify({
                "message": "Sem permissões para esta operação"
            }), 403

        return fn(*args, **kwargs)

    return wrapper

institutions_bp = Blueprint("institutions", __name__)

VALID_TYPES = [
    "Broker",
    "Bank",
    "Crowdfunding",
    "Fund Manager",
    "Savings",
    "Other"
]


def current_user_id():
    return get_jwt_identity()


def serialize_institution(item):
    return {
        "id": str(item["_id"]),
        "name": item["name"],
        "type": item["type"],
        "country": item.get("country", ""),
        "website": item.get("website", ""),
        "notes": item.get("notes", ""),
        "created_at": item["created_at"].isoformat()
    }


@institutions_bp.route("", methods=["GET"])
@jwt_required()
def list_institutions():

    db = get_database()
    user_id = current_user_id()

    institutions = db.institutions.find(
        {"user_id": user_id}
    ).sort("name", 1)

    return jsonify([
        serialize_institution(item)
        for item in institutions
    ]), 200


@institutions_bp.route("", methods=["POST"])
@jwt_required()
@write_permission_required
def create_institution():

    data = request.get_json(silent=True) or {}

    name = data.get("name", "").strip()
    institution_type = data.get("type", "").strip()

    if not name:
        return jsonify({"message": "Nome obrigatório"}), 400

    if institution_type not in VALID_TYPES:
        return jsonify({"message": "Tipo inválido"}), 400

    db = get_database()
    user_id = current_user_id()

    institution = {
        "user_id": user_id,
        "name": name,
        "type": institution_type,
        "country": data.get("country", "").strip(),
        "website": data.get("website", "").strip(),
        "notes": data.get("notes", "").strip(),
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc)
    }

    try:
        result = db.institutions.insert_one(institution)
    except DuplicateKeyError:
        return jsonify({
            "message": "Esta instituição já está registada"
        }), 409

    institution["_id"] = result.inserted_id

    return jsonify({
        "message": "Instituição criada com sucesso",
        "institution": serialize_institution(institution)
    }), 201


@institutions_bp.route("/<institution_id>", methods=["PUT"])
@jwt_required()
@write_permission_required
def update_institution(institution_id):

    if not ObjectId.is_valid(institution_id):
        return jsonify({"message": "ID inválido"}), 400

    data = request.get_json(silent=True) or {}

    name = data.get("name", "").strip()
    institution_type = data.get("type", "").strip()

    if not name:
        return jsonify({"message": "Nome obrigatório"}), 400

    if institution_type not in VALID_TYPES:
        return jsonify({"message": "Tipo inválido"}), 400

    db = get_database()
    user_id = current_user_id()

    update = {
        "name": name,
        "type": institution_type,
        "country": data.get("country", "").strip(),
        "website": data.get("website", "").strip(),
        "notes": data.get("notes", "").strip(),
        "updated_at": datetime.now(timezone.utc)
    }

    try:
        result = db.institutions.update_one(
            {
                "_id": ObjectId(institution_id),
                "user_id": user_id
            },
            {"$set": update}
        )
    except DuplicateKeyError:
        return jsonify({
            "message": "Já existe uma instituição com esse nome"
        }), 409

    if result.matched_count == 0:
        return jsonify({
            "message": "Instituição não encontrada"
        }), 404

    return jsonify({
        "message": "Instituição atualizada com sucesso"
    }), 200


@institutions_bp.route("/<institution_id>", methods=["DELETE"])
@jwt_required()
@write_permission_required
def delete_institution(institution_id):

    if not ObjectId.is_valid(institution_id):
        return jsonify({"message": "ID inválido"}), 400

    db = get_database()
    user_id = current_user_id()
    object_id = ObjectId(institution_id)

    institution = db.institutions.find_one({
        "_id": object_id,
        "user_id": user_id
    })

    if not institution:
        return jsonify({
            "message": "Instituição não encontrada"
        }), 404

    # Não permitir eliminar instituições utilizadas
    if db.transactions.find_one({
        "user_id": user_id,
        "institution_id": institution_id
    }):
        return jsonify({
            "message": "Não é possível eliminar uma instituição com operações associadas"
        }), 409

    db.institutions.delete_one({
        "_id": object_id,
        "user_id": user_id
    })

    return jsonify({
        "message": "Instituição eliminada com sucesso"
    }), 200
