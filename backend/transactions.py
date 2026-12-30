
from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    jwt_required,
    get_jwt_identity,
    get_jwt
)
from database import get_database
from bson import ObjectId
from bson.decimal128 import Decimal128
from datetime import datetime, date, timezone
from decimal import Decimal, InvalidOperation
from functools import wraps
from datetime import datetime, timezone

transactions_bp = Blueprint("transactions", __name__)

VALID_TYPES = ["BUY", "SELL"]

VALID_CURRENCIES = [
    "EUR", "USD", "GBP", "CHF", "JPY",
    "CAD", "AUD", "SEK", "NOK", "DKK"
]


def write_permission_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if get_jwt().get("role") not in ["admin", "editor"]:
            return jsonify({
                "message": "Sem permissões para esta operação"
            }), 403

        return fn(*args, **kwargs)

    return wrapper


def to_decimal(value, field_name):
    try:
        result = Decimal(str(value))
        if not result.is_finite():
            raise ValueError()
        return result
    except (InvalidOperation, ValueError, TypeError):
        raise ValueError(f"Valor inválido no campo {field_name}")


def serialize_transaction(item):
    def number(value):
        if isinstance(value, Decimal128):
            return float(value.to_decimal())
        return float(value)

    return {
        "id": str(item["_id"]),
        "type": item["type"],
        "institution_id": item["institution_id"],
        "institution_name": item.get("institution_name", ""),
        "asset_id": item["asset_id"],
        "asset_name": item.get("asset_name", ""),
        "asset_symbol": item.get("asset_symbol", ""),
        "date": item["date"],
        "quantity": number(item["quantity"]),
        "unit_price": number(item["unit_price"]),
        "currency": item["currency"],
        "exchange_rate_to_eur": number(
            item["exchange_rate_to_eur"]
        ),
        "fee": number(item["fee"]),
        "gross_amount": number(item["gross_amount"]),
        "total_amount": number(item["total_amount"]),
        "total_amount_eur": number(item["total_amount_eur"]),
        "notes": item.get("notes", ""),
        "status": item.get("status", "active"),
        "created_at": item["created_at"].isoformat(),
        "void_reason": item.get("void_reason", "")
    }


def active_transactions(db, user_id, exclude_id=None):
    query = {"user_id": user_id}

    if exclude_id:
        query["_id"] = {"$ne": exclude_id}

    operations = list(db.transactions.find(query))

    # Operações antigas sem status também são consideradas ativas.
    operations = [
        op for op in operations
        if op.get("status", "active") == "active"
    ]

    return operations

def normalize_datetime(value):
    """
    Normaliza datas para UTC.
    Datas sem timezone são interpretadas como UTC.
    """
    if isinstance(value, str):
        value = datetime.fromisoformat(value.replace("Z", "+00:00"))

    if not isinstance(value, datetime):
        raise ValueError("Formato de data inválido.")

    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)

    return value.astimezone(timezone.utc)

def get_decimal_quantity(value):
    if isinstance(value, Decimal128):
        return value.to_decimal()

    return Decimal(str(value))


def validate_position_history(
    db,
    user_id,
    candidate=None,
    exclude_id=None
):
    operations = active_transactions(
        db,
        user_id,
        exclude_id
    )

    if candidate is not None:
        operations.append(candidate)

    def sort_key(operation):
        operation_date = normalize_datetime(
            operation.get("date")
        )

        created_at = operation.get("created_at")

        if created_at is None:
            created_at = datetime.min.replace(
                tzinfo=timezone.utc
            )
        else:
            created_at = normalize_datetime(created_at)

        return operation_date, created_at

    operations.sort(key=sort_key)

    positions = {}

    for operation in operations:

        asset_id = str(operation["asset_id"])

        quantity = get_decimal_quantity(
            operation["quantity"]
        )

        current = positions.get(
            asset_id,
            Decimal("0")
        )

        if operation["type"] == "BUY":
            current += quantity

        elif operation["type"] == "SELL":
            current -= quantity

        else:
            return False, "Tipo de operação desconhecido."

        if current < 0:
            return False, (
                f"Venda não permitida! O ativo "
                f"{operation.get('asset_name', asset_id)} "
                f"não tem unidades suficientes nessa data. "
                f"Quantidade em falta: {abs(current)}."
            )

        positions[asset_id] = current

    return True, None

@transactions_bp.route("", methods=["GET"])
@jwt_required()
def list_transactions():

    db = get_database()
    user_id = get_jwt_identity()

    query = {
        "user_id": user_id
    }

    operation_type = request.args.get("type")
    asset_id = request.args.get("asset_id")
    institution_id = request.args.get("institution_id")
    status = request.args.get("status", "active")
    date_from = request.args.get("date_from")
    date_to = request.args.get("date_to")

    if operation_type:
        if operation_type not in VALID_TYPES:
            return jsonify({"message": "Tipo inválido"}), 400
        query["type"] = operation_type

    if asset_id:
        if not ObjectId.is_valid(asset_id):
            return jsonify({"message": "Ativo inválido"}), 400
        query["asset_id"] = asset_id

    if institution_id:
        if not ObjectId.is_valid(institution_id):
            return jsonify({"message": "Instituição inválida"}), 400
        query["institution_id"] = institution_id

    if status not in ["active", "void", "all"]:
        return jsonify({"message": "Estado inválido"}), 400

    if status != "all":
        query["status"] = status

    date_filter = {}

    try:
        if date_from:
            date.fromisoformat(date_from)
            date_filter["$gte"] = date_from

        if date_to:
            date.fromisoformat(date_to)
            date_filter["$lte"] = date_to

    except ValueError:
        return jsonify({"message": "Data inválida"}), 400

    if date_filter:
        query["date"] = date_filter

    operations = db.transactions.find(query).sort([
        ("date", -1),
        ("created_at", -1)
    ])

    return jsonify([
        serialize_transaction(item)
        for item in operations
    ]), 200


@transactions_bp.route("", methods=["POST"])
@jwt_required()
@write_permission_required
def create_transaction():

    data = request.get_json(silent=True) or {}

    operation_type = str(data.get("type", "")).upper()
    institution_id = str(data.get("institution_id", ""))
    asset_id = str(data.get("asset_id", ""))
    currency = str(data.get("currency", "EUR")).upper()
    operation_date = str(data.get("date", ""))

    if operation_type not in VALID_TYPES:
        return jsonify({"message": "Tipo de operação inválido"}), 400

    if not ObjectId.is_valid(institution_id):
        return jsonify({"message": "Instituição inválida"}), 400

    if not ObjectId.is_valid(asset_id):
        return jsonify({"message": "Ativo inválido"}), 400

    if currency not in VALID_CURRENCIES:
        return jsonify({"message": "Moeda inválida"}), 400

    try:
        date.fromisoformat(operation_date)
    except ValueError:
        return jsonify({"message": "Data inválida"}), 400

    try:
        quantity = to_decimal(data.get("quantity"), "quantidade")
        unit_price = to_decimal(data.get("unit_price"), "preço")
        fee = to_decimal(data.get("fee", 0), "comissão")
        exchange_rate = to_decimal(
            data.get("exchange_rate_to_eur", 1),
            "taxa de câmbio"
        )

        if quantity <= 0:
            raise ValueError("A quantidade deve ser superior a zero")

        if unit_price <= 0:
            raise ValueError("O preço unitário deve ser superior a zero")

        if fee < 0:
            raise ValueError("A comissão não pode ser negativa")

        if exchange_rate <= 0:
            raise ValueError("A taxa de câmbio deve ser superior a zero")

    except ValueError as error:
        return jsonify({"message": str(error)}), 400

    gross_amount = quantity * unit_price

    if operation_type == "BUY":
        total_amount = gross_amount + fee
    else:
        if fee > gross_amount:
            return jsonify({
                "message": "A comissão não pode exceder o valor bruto"
            }), 400

        total_amount = gross_amount - fee

    total_amount_eur = total_amount * exchange_rate

    db = get_database()
    user_id = get_jwt_identity()

    institution = db.institutions.find_one({
        "_id": ObjectId(institution_id),
        "user_id": user_id
    })

    if not institution:
        return jsonify({
            "message": "Instituição não encontrada"
        }), 404

    asset = db.assets.find_one({
        "_id": ObjectId(asset_id),
        "user_id": user_id
    })

    if not asset:
        return jsonify({
            "message": "Ativo não encontrado"
        }), 404

    now = datetime.now(timezone.utc)

    document = {
        "user_id": user_id,
        "type": operation_type,
        "institution_id": institution_id,
        "institution_name": institution["name"],
        "asset_id": asset_id,
        "asset_name": asset["name"],
        "asset_symbol": asset.get("symbol", ""),
        "date": operation_date,
        "quantity": Decimal128(quantity),
        "unit_price": Decimal128(unit_price),
        "currency": currency,
        "exchange_rate_to_eur": Decimal128(exchange_rate),
        "fee": Decimal128(fee),
        "gross_amount": Decimal128(gross_amount),
        "total_amount": Decimal128(total_amount),
        "total_amount_eur": Decimal128(total_amount_eur),
        "notes": str(data.get("notes", "")).strip(),
        "status": "active",
        "created_at": now
    }

    valid, error = validate_position_history(
        db,
        user_id,
        candidate=document
    )

    if not valid:
        return jsonify({"message": error}), 400

    result = db.transactions.insert_one(document)
    document["_id"] = result.inserted_id

    return jsonify({
        "message": "Operação registada com sucesso",
        "transaction": serialize_transaction(document)
    }), 201


@transactions_bp.route("/<transaction_id>/void", methods=["POST"])
@jwt_required()
@write_permission_required
def void_transaction(transaction_id):

    if not ObjectId.is_valid(transaction_id):
        return jsonify({"message": "ID inválido"}), 400

    data = request.get_json(silent=True) or {}
    reason = str(data.get("reason", "")).strip()

    if not reason:
        return jsonify({
            "message": "Indica o motivo da anulação"
        }), 400

    db = get_database()
    user_id = get_jwt_identity()
    object_id = ObjectId(transaction_id)

    operation = db.transactions.find_one({
        "_id": object_id,
        "user_id": user_id,
        "status": "active"
    })

    if not operation:
        return jsonify({
            "message": "Operação não encontrada ou já anulada"
        }), 404

    valid, error = validate_position_history(
        db,
        user_id,
        exclude_id=object_id
    )

    if not valid:
        return jsonify({
            "message": (
                "Não é possível anular esta operação: "
                "existem vendas que ficariam sem quantidade "
                "disponível. " + error
            )
        }), 409

    now = datetime.now(timezone.utc)

    db.transactions.update_one(
        {
            "_id": object_id,
            "user_id": user_id,
            "status": "active"
        },
        {
            "$set": {
                "status": "void",
                "void_reason": reason,
                "voided_at": now,
                "voided_by": user_id
            }
        }
    )

    return jsonify({
        "message": "Operação anulada com sucesso"
    }), 200

@transactions_bp.route("/positions", methods=["GET"])
@jwt_required()
def list_positions():

    db = get_database()
    user_id = get_jwt_identity()

    operations = active_transactions(db, user_id)

    positions = {}

    for operation in sorted(
        operations,
        key=lambda op: (
            normalize_datetime(op.get("date")),
            normalize_datetime(op.get("created_at"))
            if op.get("created_at")
            else datetime.min.replace(tzinfo=timezone.utc)
        )
    ):

        asset_id = str(operation["asset_id"])

        if asset_id not in positions:
            positions[asset_id] = {
                "asset_id": asset_id,
                "asset_name": operation.get("asset_name", ""),
                "asset_symbol": operation.get("asset_symbol", ""),
                "quantity": Decimal("0"),
                "invested_eur": Decimal("0"),
                "total_buys_eur": Decimal("0"),
                "total_sells_eur": Decimal("0"),
                "realized_profit_eur": Decimal("0")
            }

        position = positions[asset_id]

        quantity = get_decimal_quantity(
            operation["quantity"]
        )

        total_eur = get_decimal_quantity(
            operation["total_amount_eur"]
        )

        if operation["type"] == "BUY":

            position["quantity"] += quantity
            position["invested_eur"] += total_eur
            position["total_buys_eur"] += total_eur

        elif operation["type"] == "SELL":

            current_quantity = position["quantity"]

            if quantity > current_quantity:
                return jsonify({
                    "message": (
                        "Erro de integridade: existe uma "
                        "posição negativa no histórico."
                    ),
                    "asset_id": asset_id
                }), 409

            average_cost = (
                position["invested_eur"] / current_quantity
                if current_quantity > 0
                else Decimal("0")
            )

            cost_removed = average_cost * quantity

            position["quantity"] -= quantity
            position["invested_eur"] -= cost_removed
            position["total_sells_eur"] += total_eur
            position["realized_profit_eur"] += (
                total_eur - cost_removed
            )

    result = []

    for position in positions.values():

        quantity = position["quantity"]

        if quantity <= 0:
            continue

        average_cost = (
            position["invested_eur"] / quantity
        )

        result.append({
            "asset_id": position["asset_id"],
            "asset_name": position["asset_name"],
            "asset_symbol": position["asset_symbol"],
            "quantity": float(quantity),
            "average_cost_eur": float(average_cost),
            "invested_eur": float(position["invested_eur"]),
            "total_buys_eur": float(position["total_buys_eur"]),
            "total_sells_eur": float(position["total_sells_eur"]),
            "realized_profit_eur": float(
                position["realized_profit_eur"]
            )
        })

    return jsonify(result), 200