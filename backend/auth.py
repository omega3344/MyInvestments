
from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    create_access_token,
    jwt_required,
    get_jwt_identity
)
from werkzeug.security import (
    generate_password_hash,
    check_password_hash
)
from database import get_database
from datetime import datetime, timezone
from bson import ObjectId
import re

auth_bp = Blueprint("auth", __name__)


@auth_bp.route("/register", methods=["POST"])
def register():

    data = request.get_json(silent=True) or {}

    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        return jsonify({"message": "Email inválido"}), 400

    if len(password) < 12:
        return jsonify({
            "message": "A palavra-passe deve ter pelo menos 12 caracteres"
        }), 400

    db = get_database()

    # O registo público só é permitido para criar
    # a primeira conta administradora.
    if db.users.count_documents({}) > 0:
        return jsonify({
            "message": "Registo público desativado"
        }), 403

    user = {
        "email": email,
        "password_hash": generate_password_hash(
            password,
            method="scrypt"
        ),
        "role": "admin",
        "is_active": True,
        "created_at": datetime.now(timezone.utc)
    }

    try:
        result = db.users.insert_one(user)
    except Exception:
        return jsonify({
            "message": "Não foi possível criar o utilizador"
        }), 400

    return jsonify({
        "message": "Administrador criado com sucesso",
        "user_id": str(result.inserted_id)
    }), 201


@auth_bp.route("/login", methods=["POST"])
def login():

    data = request.get_json(silent=True) or {}

    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    db = get_database()

    user = db.users.find_one({"email": email})

    if (
        not user
        or not user.get("is_active")
        or not check_password_hash(
            user["password_hash"], password
        )
    ):
        return jsonify({
            "message": "Credenciais inválidas"
        }), 401

    token = create_access_token(
        identity=str(user["_id"]),
        additional_claims={"role": user["role"]}
    )

    return jsonify({
        "access_token": token,
        "user": {
            "id": str(user["_id"]),
            "email": user["email"],
            "role": user["role"]
        }
    }), 200


@auth_bp.route("/me", methods=["GET"])
@jwt_required()
def me():

    user_id = get_jwt_identity()
    db = get_database()

    user = db.users.find_one({
        "_id": ObjectId(user_id),
        "is_active": True
    })

    if not user:
        return jsonify({"message": "Utilizador não encontrado"}), 404

    return jsonify({
        "id": str(user["_id"]),
        "email": user["email"],
        "role": user["role"]
    }), 200
