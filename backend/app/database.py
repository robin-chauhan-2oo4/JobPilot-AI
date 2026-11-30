
import sqlite3
import json
from pathlib import Path

DB_PATH = Path(__file__).resolve().parents[1] / "jobpilot.db"


def save_job(job_description: str, job_data: dict, source_url: str = None):

    connection = sqlite3.connect(DB_PATH)

    try:
        cursor = connection.cursor()

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS jobs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                job_title TEXT,
                company TEXT,
                location TEXT,
                job_description TEXT NOT NULL,
                extracted_data TEXT NOT NULL,
                source_url TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        cursor.execute("""
            INSERT INTO jobs (
                job_title,
                company,
                location,
                job_description,
                extracted_data,
                source_url
            )
            VALUES (?, ?, ?, ?, ?, ?)
        """, (
            job_data.get("job_title"),
            job_data.get("company"),
            job_data.get("location"),
            job_description,
            json.dumps(job_data),
            source_url
        ))

        connection.commit()

        return cursor.lastrowid

    finally:
        connection.close()


def get_saved_jobs():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row

    try:
        cursor = connection.cursor()

        cursor.execute("""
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
        """)

        rows = cursor.fetchall()

        jobs = []

        for row in rows:
            job = dict(row)
            job["extracted_data"] = json.loads(job["extracted_data"])
            jobs.append(job)

        return jobs

    finally:
        connection.close()


def get_job_by_id(job_id: int):
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row

    try:
        cursor = connection.cursor()

        cursor.execute(
            "SELECT * FROM jobs WHERE id = ?",
            (job_id,)
        )

        row = cursor.fetchone()

        if row is None:
            return None

        job = dict(row)
        job["extracted_data"] = json.loads(job["extracted_data"])

        return job

    finally:
        connection.close()
