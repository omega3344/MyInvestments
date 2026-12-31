
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from database import get_database
from bson import ObjectId
from bson.decimal128 import Decimal128
from decimal import Decimal, InvalidOperation
from datetime import date, datetime, timezone
from functools import wraps


income_bp = Blueprint("income", __name__)

VALID_TYPES = [
    "DIVIDEND",
    "INTEREST",
    "COUPON",
    "DISTRIBUTION",
    "OTHER"
]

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


def decimal_value(value):
    if isinstance(value, Decimal128):
        return value.to_decimal()

    return Decimal(str(value))


def serialize_income(item):
    def number(value):
        return float(decimal_value(value))

    return {
        "id": str(item["_id"]),
        "type": item["type"],
        "institution_id": item["institution_id"],
        "institution_name": item.get("institution_name", ""),
        "asset_id": item.get("asset_id", ""),
        "asset_name": item.get("asset_name", ""),
        "asset_symbol": item.get("asset_symbol", ""),
        "payment_date": item["payment_date"],
        "gross_amount": number(item["gross_amount"]),
        "withholding_tax": number(item["withholding_tax"]),
        "other_tax": number(item["other_tax"]),
        "net_amount": number(item["net_amount"]),
        "currency": item["currency"],
        "exchange_rate_to_eur": number(
            item["exchange_rate_to_eur"]
        ),
        "gross_amount_eur": number(item["gross_amount_eur"]),
        "withholding_tax_eur": number(
            item["withholding_tax_eur"]
        ),
        "other_tax_eur": number(item["other_tax_eur"]),
        "net_amount_eur": number(item["net_amount_eur"]),
        "notes": item.get("notes", ""),
        "created_at": item["created_at"].isoformat(),
        "updated_at": (
            item["updated_at"].isoformat()
            if item.get("updated_at")
            else None
        )
    }


def validate_income_data(data, db, user_id):
    income_type = str(data.get("type", "")).upper()
    institution_id = str(data.get("institution_id", "")).strip()
    asset_id = str(data.get("asset_id", "") or "").strip()
    currency = str(data.get("currency", "EUR")).upper()
    payment_date = str(data.get("payment_date", "")).strip()

    if income_type not in VALID_TYPES:
        raise ValueError("Tipo de rendimento inválido.")

    if not ObjectId.is_valid(institution_id):
        raise ValueError("Instituição inválida.")

    if asset_id and not ObjectId.is_valid(asset_id):
        raise ValueError("Ativo inválido.")

    if currency not in VALID_CURRENCIES:
        raise ValueError("Moeda inválida.")

    try:
        date.fromisoformat(payment_date)
    except ValueError:
        raise ValueError("Data de pagamento inválida.")

    institution = db.institutions.find_one({
        "_id": ObjectId(institution_id),
        "user_id": user_id
    })

    if not institution:
        raise ValueError("Instituição não encontrada.")

    asset = None

    if asset_id:
        asset = db.assets.find_one({
            "_id": ObjectId(asset_id),
            "user_id": user_id
        })

        if not asset:
            raise ValueError("Ativo não encontrado.")

    gross_amount = to_decimal(
        data.get("gross_amount"),
        "valor bruto"
    )

    withholding_tax = to_decimal(
        data.get("withholding_tax", 0),
        "retenção na fonte"
    )

    other_tax = to_decimal(
        data.get("other_tax", 0),
        "outros impostos"
    )

    exchange_rate = to_decimal(
        data.get("exchange_rate_to_eur", 1),
        "taxa de câmbio"
    )

    if gross_amount <= 0:
        raise ValueError("O valor bruto deve ser superior a zero.")

    if withholding_tax < 0 or other_tax < 0:
        raise ValueError("Os impostos não podem ser negativos.")

    if withholding_tax + other_tax > gross_amount:
        raise ValueError(
            "O total de impostos não pode exceder o valor bruto."
        )

    if exchange_rate <= 0:
        raise ValueError(
            "A taxa de câmbio deve ser superior a zero."
        )

    net_amount = gross_amount - withholding_tax - other_tax

    return {
        "type": income_type,
        "institution_id": institution_id,
        "institution_name": institution["name"],
        "asset_id": asset_id,
        "asset_name": asset["name"] if asset else "",
        "asset_symbol": asset.get("symbol", "") if asset else "",
        "payment_date": payment_date,
        "gross_amount": Decimal128(gross_amount),
        "withholding_tax": Decimal128(withholding_tax),
        "other_tax": Decimal128(other_tax),
        "net_amount": Decimal128(net_amount),
        "currency": currency,
        "exchange_rate_to_eur": Decimal128(exchange_rate),
        "gross_amount_eur": Decimal128(
            gross_amount * exchange_rate
        ),
        "withholding_tax_eur": Decimal128(
            withholding_tax * exchange_rate
        ),
        "other_tax_eur": Decimal128(
            other_tax * exchange_rate
        ),
        "net_amount_eur": Decimal128(
            net_amount * exchange_rate
        ),
        "notes": str(data.get("notes", "")).strip()
    }


@income_bp.route("", methods=["GET"])
@jwt_required()
def list_income():
    db = get_database()
    user_id = get_jwt_identity()

    query = {"user_id": user_id}

    income_type = request.args.get("type")
    asset_id = request.args.get("asset_id")
    institution_id = request.args.get("institution_id")
    date_from = request.args.get("date_from")
    date_to = request.args.get("date_to")

    if income_type:
        income_type = income_type.upper()

        if income_type not in VALID_TYPES:
            return jsonify({
                "message": "Tipo de rendimento inválido."
            }), 400

        query["type"] = income_type

    if asset_id:
        if not ObjectId.is_valid(asset_id):
            return jsonify({"message": "Ativo inválido."}), 400

        query["asset_id"] = asset_id

    if institution_id:
        if not ObjectId.is_valid(institution_id):
            return jsonify({
                "message": "Instituição inválida."
            }), 400

        query["institution_id"] = institution_id

    date_filter = {}

    try:
        if date_from:
            date.fromisoformat(date_from)
            date_filter["$gte"] = date_from

        if date_to:
            date.fromisoformat(date_to)
            date_filter["$lte"] = date_to

    except ValueError:
        return jsonify({"message": "Data inválida."}), 400

    if date_filter:
        query["payment_date"] = date_filter

    items = db.income.find(query).sort([
        ("payment_date", -1),
        ("created_at", -1)
    ])

    return jsonify([
        serialize_income(item) for item in items
    ]), 200


@income_bp.route("", methods=["POST"])
@jwt_required()
@write_permission_required
def create_income():
    data = request.get_json(silent=True) or {}

    db = get_database()
    user_id = get_jwt_identity()

    try:
        document = validate_income_data(data, db, user_id)
    except ValueError as error:
        return jsonify({"message": str(error)}), 400

    now = datetime.now(timezone.utc)

    document["user_id"] = user_id
    document["created_at"] = now

    result = db.income.insert_one(document)
    document["_id"] = result.inserted_id

    return jsonify({
        "message": "Rendimento registado com sucesso.",
        "income": serialize_income(document)
    }), 201


@income_bp.route("/<income_id>", methods=["PUT"])
@jwt_required()
@write_permission_required
def update_income(income_id):
    if not ObjectId.is_valid(income_id):
        return jsonify({"message": "ID inválido."}), 400

    db = get_database()
    user_id = get_jwt_identity()

    existing = db.income.find_one({
        "_id": ObjectId(income_id),
        "user_id": user_id
    })

    if not existing:
        return jsonify({
            "message": "Rendimento não encontrado."
        }), 404

    data = request.get_json(silent=True) or {}

    try:
        document = validate_income_data(data, db, user_id)
    except ValueError as error:
        return jsonify({"message": str(error)}), 400

    document["updated_at"] = datetime.now(timezone.utc)

    db.income.update_one(
        {
            "_id": ObjectId(income_id),
            "user_id": user_id
        },
        {"$set": document}
    )

    updated = db.income.find_one({
        "_id": ObjectId(income_id),
        "user_id": user_id
    })

    return jsonify({
        "message": "Rendimento atualizado com sucesso.",
        "income": serialize_income(updated)
    }), 200


@income_bp.route("/<income_id>", methods=["DELETE"])
@jwt_required()
@write_permission_required
def delete_income(income_id):
    if not ObjectId.is_valid(income_id):
        return jsonify({"message": "ID inválido."}), 400

    db = get_database()
    user_id = get_jwt_identity()

    result = db.income.delete_one({
        "_id": ObjectId(income_id),
        "user_id": user_id
    })

    if result.deleted_count == 0:
        return jsonify({
            "message": "Rendimento não encontrado."
        }), 404

    return jsonify({
        "message": "Rendimento eliminado com sucesso."
    }), 200


@income_bp.route("/summary", methods=["GET"])
@jwt_required()
def income_summary():
    db = get_database()
    user_id = get_jwt_identity()

    date_from = request.args.get("date_from")
    date_to = request.args.get("date_to")

    query = {"user_id": user_id}

    date_filter = {}

    try:
        if date_from:
            date.fromisoformat(date_from)
            date_filter["$gte"] = date_from

        if date_to:
            date.fromisoformat(date_to)
            date_filter["$lte"] = date_to

    except ValueError:
        return jsonify({"message": "Data inválida."}), 400

    if date_filter:
        query["payment_date"] = date_filter

    items = list(db.income.find(query))

    gross = Decimal("0")
    withholding = Decimal("0")
    other_tax = Decimal("0")
    net = Decimal("0")

    for item in items:
        gross += decimal_value(item["gross_amount_eur"])
        withholding += decimal_value(item["withholding_tax_eur"])
        other_tax += decimal_value(item["other_tax_eur"])
        net += decimal_value(item["net_amount_eur"])

    return jsonify({
        "count": len(items),
        "gross_amount_eur": float(gross),
        "withholding_tax_eur": float(withholding),
        "other_tax_eur": float(other_tax),
        "total_tax_eur": float(withholding + other_tax),
        "net_amount_eur": float(net)
    }), 200


@income_bp.route("/analytics", methods=["GET"])
@jwt_required()
def income_analytics():
    db = get_database()
    user_id = get_jwt_identity()

    date_from = request.args.get("date_from")
    date_to = request.args.get("date_to")

    query = {"user_id": user_id}
    date_filter = {}

    try:
        if date_from:
            date.fromisoformat(date_from)
            date_filter["$gte"] = date_from

        if date_to:
            date.fromisoformat(date_to)
            date_filter["$lte"] = date_to

        if date_from and date_to and date_from > date_to:
            return jsonify({
                "message": "A data inicial não pode ser posterior à data final."
            }), 400

    except ValueError:
        return jsonify({"message": "Data inválida."}), 400

    if date_filter:
        query["payment_date"] = date_filter

    items = list(
        db.income.find(query).sort("payment_date", 1)
    )

    def new_bucket():
        return {
            "count": 0,
            "gross_amount_eur": Decimal("0"),
            "withholding_tax_eur": Decimal("0"),
            "other_tax_eur": Decimal("0"),
            "total_tax_eur": Decimal("0"),
            "net_amount_eur": Decimal("0")
        }

    def add_to_bucket(bucket, item):
        gross = decimal_value(item["gross_amount_eur"])
        withholding = decimal_value(item["withholding_tax_eur"])
        other_tax = decimal_value(item["other_tax_eur"])
        net = decimal_value(item["net_amount_eur"])

        bucket["count"] += 1
        bucket["gross_amount_eur"] += gross
        bucket["withholding_tax_eur"] += withholding
        bucket["other_tax_eur"] += other_tax
        bucket["total_tax_eur"] += withholding + other_tax
        bucket["net_amount_eur"] += net

    def serialize_bucket(bucket):
        return {
            key: (
                float(value)
                if isinstance(value, Decimal)
                else value
            )
            for key, value in bucket.items()
        }

    totals = new_bucket()
    monthly = {}
    by_type = {}
    by_institution = {}
    by_asset = {}
    yearly = {}

    for item in items:
        payment_date = item["payment_date"]
        year = payment_date[:4]
        month = payment_date[:7]

        add_to_bucket(totals, item)

        if month not in monthly:
            monthly[month] = new_bucket()

        add_to_bucket(monthly[month], item)

        if year not in yearly:
            yearly[year] = new_bucket()

        add_to_bucket(yearly[year], item)

        income_type = item.get("type", "OTHER")

        if income_type not in by_type:
            by_type[income_type] = new_bucket()

        add_to_bucket(by_type[income_type], item)

        institution_id = item.get("institution_id", "")
        institution_name = item.get(
            "institution_name",
            "Instituição desconhecida"
        )

        if institution_id not in by_institution:
            by_institution[institution_id] = {
                "institution_id": institution_id,
                "institution_name": institution_name,
                **new_bucket()
            }

        add_to_bucket(by_institution[institution_id], item)

        asset_id = item.get("asset_id") or "unassigned"

        if asset_id not in by_asset:
            by_asset[asset_id] = {
                "asset_id": (
                    item.get("asset_id") or None
                ),
                "asset_name": (
                    item.get("asset_name") or "Sem ativo associado"
                ),
                "asset_symbol": item.get("asset_symbol", ""),
                **new_bucket()
            }

        add_to_bucket(by_asset[asset_id], item)

    return jsonify({
        "totals": serialize_bucket(totals),

        "monthly": [
            {
                "period": period,
                **serialize_bucket(values)
            }
            for period, values in sorted(monthly.items())
        ],

        "by_type": [
            {
                "type": income_type,
                **serialize_bucket(values)
            }
            for income_type, values in sorted(by_type.items())
        ],

        "by_institution": [
            {
                "institution_id": values["institution_id"],
                "institution_name": values["institution_name"],
                **serialize_bucket({
                    key: value
                    for key, value in values.items()
                    if key not in [
                        "institution_id",
                        "institution_name"
                    ]
                })
            }
            for values in sorted(
                by_institution.values(),
                key=lambda x: x["net_amount_eur"],
                reverse=True
            )
        ],

        "by_asset": [
            {
                "asset_id": values["asset_id"],
                "asset_name": values["asset_name"],
                "asset_symbol": values["asset_symbol"],
                **serialize_bucket({
                    key: value
                    for key, value in values.items()
                    if key not in [
                        "asset_id",
                        "asset_name",
                        "asset_symbol"
                    ]
                })
            }
            for values in sorted(
                by_asset.values(),
                key=lambda x: x["net_amount_eur"],
                reverse=True
            )
        ],

        "yearly": [
            {
                "year": year,
                **serialize_bucket(values)
            }
            for year, values in sorted(yearly.items())
        ]
    }), 200
