
import logging
import requests

logger = logging.getLogger(__name__)

HIMALAYAS_SEARCH_URL = "https://himalayas.app/jobs/api/search"


def search_himalayas_jobs(
    roles: list[str],
    locations: list[str],
    limit: int = 20
) -> list[dict]:
    """
    Fetch entry-level jobs from Himalayas and normalize their data.
    Location filtering will be handled separately.
    """

    all_jobs = []
    seen_jobs = set()

    for role in roles:
        params = {
            "q": role,
            "country": "IN",
            "seniority": "Entry-level",
            "employment_type": "Full Time",
            "sort": "recent",
            "limit": limit
        }

        try:
            response = requests.get(
                HIMALAYAS_SEARCH_URL,
                params=params,
                timeout=20
            )
            response.raise_for_status()

            data = response.json()

            for job in data.get("jobs", []):
                job_id = job.get("guid") or job.get("applicationLink")

                if not job_id or job_id in seen_jobs:
                    continue

                seen_jobs.add(job_id)

                all_jobs.append({
                    "source": "Himalayas",
                    "source_id": job_id,
                    "title": job.get("title", ""),
                    "company": job.get("companyName", ""),

                    "location_restrictions": (
                        job.get("locationRestrictions") or []
                    ),
                    "timezone_restrictions": (
                        job.get("timezoneRestrictions") or []
                    ),

                    "employment_type": job.get("employmentType", ""),
                    "seniority": job.get("seniority") or [],

                    "salary": {
                        "minimum": job.get("minSalary"),
                        "maximum": job.get("maxSalary"),
                        "currency": job.get("currency"),
                        "period": job.get("salaryPeriod")
                    },

                    "description": job.get("description", ""),
                    "summary": job.get("excerpt", ""),

                    "posted_date": job.get("pubDate"),
                    "expiry_date": job.get("expiryDate"),

                    "application_url": job.get("applicationLink", "")
                })

        except requests.RequestException:
            logger.exception(
                "Himalayas search failed for role: %s",
                role
            )

    return all_jobs
