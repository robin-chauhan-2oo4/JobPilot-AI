"""Read-only JobsForce India public jobs API client."""

import logging
from typing import Any

import requests

logger = logging.getLogger(__name__)

JOBSFORCE_SEARCH_URL = "https://jobsforceindia.com/api/public/v1/jobs"


def search_jobsforce_jobs(
    roles: list[str],
    locations: list[str],
    per_page: int = 20,
    pages_per_search: int = 2,
) -> list[dict[str, Any]]:
    """Fetch a broader set, then let JobPilot apply consistent local filters.

    Avoid sending fresher=true and experience_years=0 here: those strict
    server-side filters can hide junior roles whose API metadata is incomplete.
    """
    jobs: list[dict[str, Any]] = []
    seen: set[str] = set()
    session = requests.Session()
    successful_requests = 0
    request_failures = 0
    session.headers.update({"User-Agent": "JobPilot-AI/1.0 (job discovery)"})

    try:
        for role in roles:
            for location in locations:
                for page in range(1, min(max(pages_per_search, 1), 3) + 1):
                    params = {
                        "q": role,
                        "city": location,
                        "job_type": "full-time",
                        "page": page,
                        "per_page": min(max(per_page, 1), 20),
                    }
                    try:
                        response = session.get(
                            JOBSFORCE_SEARCH_URL, params=params, timeout=20)
                        response.raise_for_status()
                        payload = response.json()
                        successful_requests += 1
                    except requests.RequestException:
                        request_failures += 1
                        logger.exception(
                            "JobsForce request failed for role=%s city=%s page=%s",
                            role, location, page,
                        )
                        break
                    except ValueError:
                        request_failures += 1
                        logger.exception("JobsForce returned invalid JSON")
                        break

                    results = payload.get("results", []) if isinstance(
                        payload, dict) else []
                    if not isinstance(results, list) or not results:
                        break

                    for item in results:
                        if not isinstance(item, dict):
                            continue
                        job_id = str(item.get("id") or item.get(
                            "url") or "").strip()
                        if not job_id or job_id in seen:
                            continue
                        seen.add(job_id)

                        hiring = item.get("hiring") or {}
                        location_data = item.get("location") or {}
                        experience = item.get("experience") or {}
                        salary = item.get("salary") or {}
                        company = hiring.get("display") or hiring.get(
                            "name") or "JobsForce India listing"

                        jobs.append({
                            "source": "JobsForce India",
                            "source_id": job_id,
                            "title": item.get("title") or "",
                            "company": company,
                            "hiring_type": hiring.get("type"),
                            "location": location_data.get("city") or location_data.get("state") or location,
                            "country": location_data.get("country") or "India",
                            "is_remote": bool(location_data.get("remote")) or item.get("work_mode") == "remote",
                            "work_mode": item.get("work_mode") or "onsite",
                            "employment_type": item.get("job_type") or "",
                            "seniority": experience.get("label") or "",
                            "experience_min_years": experience.get("min_years"),
                            "experience_max_years": experience.get("max_years"),
                            "fresher_friendly": bool(experience.get("fresher_friendly")),
                            "salary": salary,
                            "summary": item.get("summary") or "",
                            "description": item.get("description") or item.get("summary") or "",
                            "posted_date": item.get("posted_date"),
                            "expiry_date": item.get("valid_through"),
                            "source_url": item.get("url") or "",
                            "application_url": item.get("apply_url") or item.get("url") or "",
                        })

                    if not payload.get("has_more") or not payload.get("next_page"):
                        break
    finally:
        session.close()

    if request_failures and successful_requests == 0:
        raise RuntimeError("JobsForce API could not be reached")
    return jobs
