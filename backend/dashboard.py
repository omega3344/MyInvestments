
from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from database import get_database

dashboard_bp = Blueprint("dashboard", __name__)


@dashboard_bp.route("/summary", methods=["GET"])
@jwt_required()
def summary():

    user_id = get_jwt_identity()
    db = get_database()

    return jsonify({
        "currency": "EUR",
        "total_value": 0,
        "invested_capital": 0,
        "unrealized_result": 0,
        "realized_result": 0,
        "income_received": 0,
        "institutions_count": db.institutions.count_documents({
            "user_id": user_id
        }),
        "assets_count": db.assets.count_documents({
            "user_id": user_id
        }),
        "transactions_count": db.transactions.count_documents({
            "user_id": user_id
        }),
        "income_count": db.income.count_documents({
            "user_id": user_id
        }),
        "has_investments": db.transactions.count_documents({
            "user_id": user_id
        }) > 0
    }), 200
