
from flask import Flask, jsonify
from flask_jwt_extended import JWTManager
from flask_cors import CORS

from config import Config
from database import test_connection
from auth import auth_bp

from dashboard import dashboard_bp
from institutions import institutions_bp
from assets import assets_bp

from transactions import transactions_bp
from income import income_bp

app = Flask(__name__)

app.register_blueprint(
    assets_bp,
    url_prefix="/api/assets"
)

app.register_blueprint(
    dashboard_bp,
    url_prefix="/api/dashboard"
)

app.register_blueprint(
    institutions_bp,
    url_prefix="/api/institutions"
)

app.register_blueprint(
    transactions_bp,
    url_prefix="/api/transactions"
)

app.register_blueprint(
    income_bp,
    url_prefix="/api/income"
)

app.config["JWT_SECRET_KEY"] = Config.JWT_SECRET

if not Config.JWT_SECRET:
    raise RuntimeError("JWT_SECRET não configurado.")

app.config["JWT_ACCESS_TOKEN_EXPIRES"] = 28800

jwt = JWTManager(app)

# Durante o desenvolvimento local.
# Em produção, restringir aos domínios autorizados.
CORS(app)

app.register_blueprint(
    auth_bp,
    url_prefix="/api/auth"
)


@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "application": "My Investments",
        "version": "1.0.0",
        "status": "running"
    })


@app.route("/api/health", methods=["GET"])
def health():

    result = test_connection()

    if result["success"]:
        return jsonify({
            "status": "healthy",
            "database": result["database"],
            "message": result["message"]
        }), 200

    return jsonify({
        "status": "error",
        "message": "Database unavailable"
    }), 503


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=(Config.ENVIRONMENT == "development")
    )
