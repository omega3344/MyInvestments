import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    MONGO_URI = os.getenv("MONGO_URI")
    MONGO_DB_NAME = os.getenv(
        "MONGO_DB_NAME",
        "myinvestments"
    )

    JWT_SECRET = os.getenv("JWT_SECRET")
    JWT_EXPIRES_HOURS = int(
        os.getenv("JWT_EXPIRES_HOURS", "8")
    )

    ENVIRONMENT = os.getenv(
        "FLASK_ENV",
        "development"
    )