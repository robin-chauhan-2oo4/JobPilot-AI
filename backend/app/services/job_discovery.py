
import os
import logging
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types

BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env")

logger = logging.getLogger(__name__)


def discover_jobs(role: str, location: str):
    api_keys = [
        key.strip()
        for key in os.getenv("GEMINI_API_KEYS", "").split(",")
        if key.strip()
    ]

    model_name = os.getenv(
        "GEMINI_MODEL",
        "gemini-3.1-flash-lite"
    )

    if not api_keys:
        raise ValueError("No Gemini API keys configured")

    prompt = f"""
    Find currently open job vacancies matching these preferences:

    Role: {role}
    Location: {location}
    Experience: Fresher or 0-1 years
    Employment: Full-time

    Requirements:
    1. Search for actual job listings, not search result pages.
    2. Prioritize official employer career pages.
    3. Include company name, job title, location and experience.
    4. Include the direct application URL.
    5. Include the source URL used to verify the listing.
    6. Do not invent jobs or application links.
    7. If you cannot verify that a vacancy is open, say so.
    """

    last_error = None

    for index, api_key in enumerate(api_keys):
        try:
            client = genai.Client(api_key=api_key)

            response = client.models.generate_content(
                model=model_name,
                contents="Reply with exactly: TEST_OK"
            )

            print(response.text)

            if not response.text:
                raise ValueError("Gemini returned an empty response")

            return {
                "results": response.text,
                "grounding_metadata": (
                    response.candidates[0].grounding_metadata
                    if response.candidates
                    else None
                )
            }

        except Exception as error:
            last_error = error
            logger.exception(
                "Job discovery failed using API key %s",
                index + 1
            )

    raise RuntimeError(
        "Job discovery failed with all configured API keys"
    ) from last_error


if __name__ == "__main__":
    result = discover_jobs(
        role="Junior MERN Stack Developer",
        location="Faridabad, India"
    )

    print("\n========== JOB SEARCH RESULTS ==========\n")
    print(result["results"])

    print("\n========== GROUNDING METADATA ==========\n")
    print(result["grounding_metadata"])
