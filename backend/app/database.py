
import os
from dotenv import load_dotenv

load_dotenv()
import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb


def get_connection():
    database_url = os.getenv("DATABASE_URL")

    if not database_url:
        raise RuntimeError(
            "DATABASE_URL environment variable is not configured")

    return psycopg.connect(
        database_url,
        row_factory=dict_row
    )


def create_tables():
    with get_connection() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS jobs (
                id SERIAL PRIMARY KEY,
                job_title TEXT,
                company TEXT,
                location TEXT,
                job_description TEXT NOT NULL,
                extracted_data JSONB NOT NULL,
                source_url TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)


def save_job(job_description: str, job_data: dict, source_url: str = None):
    create_tables()

    with get_connection() as connection:
        row = connection.execute("""
            INSERT INTO jobs (
                job_title,
                company,
                location,
                job_description,
                extracted_data,
                source_url
            )
            VALUES (%s, %s, %s, %s, %s, %s)
            RETURNING id
        """, (
            job_data.get("job_title"),
            job_data.get("company"),
            job_data.get("location"),
            job_description,
            Jsonb(job_data),
            source_url
        )).fetchone()

        return row["id"]


def get_saved_jobs():
    create_tables()

    with get_connection() as connection:
        rows = connection.execute("""
            SELECT
                id,
                job_title,
                company,
                location,
                job_description,
                extracted_data,
                source_url,
                created_at
            FROM jobs
            ORDER BY id DESC
        """).fetchall()

        return rows


def get_job_by_id(job_id: int):
    create_tables()

    with get_connection() as connection:
        row = connection.execute("""
            SELECT *
            FROM jobs
            WHERE id = %s
        """, (job_id,)).fetchone()

        return row
