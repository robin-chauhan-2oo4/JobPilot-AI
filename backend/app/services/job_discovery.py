"""Aggregated job discovery from Himalayas and JobsForce India."""

import logging
import re
from html import unescape
from urllib.parse import urlencode
from typing import Any

from app.services.himalayas_client import search_himalayas_jobs
from app.services.jobsforce_client import search_jobsforce_jobs

logger = logging.getLogger(__name__)

DEFAULT_NCR_LOCATIONS = ["Faridabad", "Gurugram", "Delhi", "Noida"]


def build_job_search_links(roles: list[str], locations: list[str]) -> list[dict]:
    results = []
    for role in roles:
        for location in locations:
            naukri_slug = re.sub(r"[^a-z0-9]+", "-", role.lower()).strip("-")
            location_slug = re.sub(
                r"[^a-z0-9]+", "-", location.lower()).strip("-")
            linkedin_params = urlencode(
                {"keywords": role, "location": location})
            results.append({
                "role": role,
                "location": location,
                "platforms": [
                    {"name": "Naukri", "search_url": f"https://www.naukri.com/{naukri_slug}-jobs-in-{location_slug}"},
                    {"name": "LinkedIn",
                        "search_url": f"https://www.linkedin.com/jobs/search/?{linkedin_params}"},
                    {"name": "Cutshort", "search_url": "https://cutshort.io/jobs"},
                ],
            })
    return results


def _clean(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, (list, tuple, set)):
        return ", ".join(str(part) for part in value if part)
    return str(value).strip()


def _plain_text(value: Any) -> str:
    text = unescape(_clean(value))
    text = re.sub(r"<[^>]*>", " ", text)
    return re.sub(r"\s+", " ", text).strip().casefold()


def _is_full_time(job: dict) -> bool:
    title = _clean(job.get("title")).casefold()
    if "intern" in title or "internship" in title:
        return False
    value = _clean(job.get("employment_type")
                   or job.get("job_type")).casefold()
    return any(term in value for term in ("full time", "full-time", "fulltime"))


def _experience_requirement(job: dict) -> dict:
    """Extract mandatory experience, ignoring degree/experience alternatives."""
    structured_min = job.get("experience_min_years")
    structured_max = job.get("experience_max_years")
    if structured_min not in (None, ""):
        try:
            return {
                "minimum": float(structured_min),
                "maximum": float(structured_max) if structured_max not in (None, "") else None,
                "phrase": "",
                "alternative_only": False,
            }
        except (TypeError, ValueError):
            pass

    text = _plain_text(" ".join([
        _clean(job.get("title")),
        _clean(job.get("summary")),
        _clean(job.get("description")),
    ]))

    # Remove experience clauses explicitly presented as an alternative to a degree
    # or schooling, rather than a mandatory years-of-experience requirement.
    alternative_patterns = (
        r"(?:computer science|bachelor'?s?|undergraduate|university|college)?"
        r"\s*(?:degree|qualification)\s+or\s+\d+(?:\.\d+)?\+?\s*"
        r"(?:years?|yrs?)\s+of\s+(?:web\s+development\s+)?experience",
        r"\d+(?:\.\d+)?\+?\s*(?:years?|yrs?)\s+or\s+"
        r"(?:schooling|education|degree|equivalent experience)",
    )
    cleaned_text = text
    for pattern in alternative_patterns:
        cleaned_text = re.sub(pattern, " ", cleaned_text)

    range_match = re.search(
        r"\b(\d+(?:\.\d+)?)\s*(?:-|to|–)\s*"
        r"(\d+(?:\.\d+)?)\s*(?:years?|yrs?)\b",
        cleaned_text,
    )
    if range_match:
        return {
            "minimum": float(range_match.group(1)),
            "maximum": float(range_match.group(2)),
            "phrase": range_match.group(0),
            "alternative_only": False,
        }

    patterns = (
        r"(?:at least|minimum(?: of)?|min\.?)\s*"
        r"(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)",
        r"\b(\d+(?:\.\d+)?)\s*\+\s*(?:years?|yrs?)\b",
        r"\b(\d+(?:\.\d+)?)\s*(?:years?|yrs?)\s+"
        r"(?:of\s+)?(?:relevant\s+|work\s+|professional\s+|post[- ]graduate\s+|post[- ]graduate\s+working\s+)?experience\b",
    )
    found = []
    for pattern in patterns:
        found.extend(float(value)
                     for value in re.findall(pattern, cleaned_text))

    if found:
        # Multiple mandatory requirements are cumulative; use the highest minimum.
        value = max(found)
        return {
            "minimum": value,
            "maximum": None,
            "phrase": f"{value:g} years",
            "alternative_only": False,
        }

    return {
        "minimum": None,
        "maximum": None,
        "phrase": "",
        "alternative_only": False,
    }


def _required_experience_years(job: dict) -> float | None:
    return _experience_requirement(job)["minimum"]


def _eligibility_warning(job: dict) -> str | None:
    requirement = _experience_requirement(job)
    minimum = requirement["minimum"]
    maximum = requirement["maximum"]
    text = _plain_text(" ".join([
        _clean(job.get("summary")), _clean(job.get("description"))
    ]))

    if minimum is not None and minimum > 1:
        return (
            f"Requires at least {minimum:g} years of experience; "
            "outside your 0–1 year target."
        )

    if minimum == 1 and any(term in text for term in (
        "post-graduate", "post graduate", "post-graduation", "after graduation"
    )):
        return (
            "Requires 1 year of post-graduate experience; your internship may not "
            "satisfy this requirement. Confirm with the employer."
        )

    if minimum == 1 and maximum is not None and maximum > 1:
        return (
            f"Advertised experience range is {minimum:g}–{maximum:g} years; "
            "confirm whether freshers are considered."
        )

    if minimum == 1:
        return (
            "The listing mentions 1 year of experience; confirm whether your "
            "internship and project experience meet the employer's requirement."
        )

    if minimum is None:
        seniority = _clean(job.get("seniority")).casefold()
        if any(term in seniority for term in (
            "entry-level", "entry level", "junior", "trainee", "fresher"
        )):
            return "Experience requirement is not clearly stated; confirm with the employer."

    return None


def _experience_is_eligible(job: dict) -> bool:
    """Keep fresher/entry-level roles whose minimum requirement is <= 1 year."""
    minimum = _required_experience_years(job)
    if minimum is not None:
        return minimum <= 1

    seniority = _clean(job.get("seniority")).casefold()
    text = _plain_text(" ".join([
        seniority, _clean(job.get("summary")), _clean(job.get("description"))
    ]))
    entry_level = any(term in seniority for term in (
        "entry-level", "entry level", "fresher", "junior", "trainee"
    ))
    explicit_fresher = bool(re.search(
        r"\b(fresher|entry.level|no experience|0\s*(?:-|to)\s*1\s*years?|up to 1 year)\b",
        text,
    ))
    return entry_level or explicit_fresher or bool(job.get("fresher_friendly"))


def _location_is_eligible(job: dict, requested_locations: list[str]) -> bool:
    location = _clean(job.get("location")).casefold()
    restrictions = _clean(job.get("location_restrictions")).casefold()
    is_remote = bool(job.get("is_remote")) or "remote" in _clean(
        job.get("work_mode")).casefold()

    if is_remote:
        return not restrictions or any(
            term in restrictions for term in ("india", "worldwide", "global", "anywhere")
        )

    if not requested_locations:
        return True
    requested = [place.casefold() for place in requested_locations]
    return any(place in location for place in requested) or any(
        place in restrictions for place in requested
    )


def _normalize_himalayas(job: dict) -> dict:
    restrictions = job.get("location_restrictions") or []
    seniority = job.get("seniority") or []
    return {
        "source": "Himalayas",
        "source_id": job.get("source_id"),
        "title": _clean(job.get("title")),
        "company": _clean(job.get("company")),
        "location": _clean(restrictions) or "Remote (India eligibility requested)",
        "country": "India",
        "is_remote": True,
        "work_mode": "remote",
        "employment_type": _clean(job.get("employment_type")),
        "seniority": _clean(seniority),
        "experience_min_years": None,
        "experience_max_years": None,
        "fresher_friendly": None,
        "salary": job.get("salary") or {},
        "summary": _clean(job.get("summary")),
        "description": _clean(job.get("description")),
        "posted_date": job.get("posted_date"),
        "expiry_date": job.get("expiry_date"),
        "source_url": _clean(job.get("application_url")),
        "application_url": _clean(job.get("application_url")),
        "location_restrictions": restrictions,
    }


def _role_relevance(job: dict, requested_roles: list[str]) -> str:
    """Classify a listing against requested software-development roles."""
    title = _plain_text(job.get("title"))
    summary = _plain_text(job.get("summary"))
    description = _plain_text(job.get("description"))
    body = f"{summary} {description}"

    unrelated_titles = (
        "quality assurance", "qa engineer", "manual tester", "automation tester",
        "sales", "business development", "marketing", " hr ", "recruiter",
        "data analyst", "accountant", "customer support", "technical support",
    )
    if any(term.strip() in f" {title} " for term in unrelated_titles):
        return "irrelevant"

    stack_groups = {
        "frontend_framework": ("react", "react.js", "reactjs", "next.js", "nextjs", "vue", "angular"),
        "javascript": ("javascript", "typescript", "node.js", "node js"),
        "web_ui": ("html", "css", "frontend", "front-end", "user interface", "ui development"),
        "backend": ("node.js", "node js", "express", "express.js", "rest api", "restful api"),
    }
    matched_groups = sum(
        1 for terms in stack_groups.values() if any(term in body for term in terms)
    )

    direct_aliases = (
        "full stack", "full-stack", "mern", "frontend", "front-end",
        "backend", "back-end", "react developer", "node.js developer",
        "node js developer", "software developer (frontend)",
        "frontend trainee", "front-end trainee", "fe trainee",
        "ui developer", "web ui engineer",
    )
    if any(alias in title for alias in direct_aliases):
        # Require at least one concrete web-stack signal for abbreviated/UI titles.
        if any(alias in title for alias in ("fe", "ui")):
            return "relevant" if matched_groups >= 1 else "related"
        return "relevant"

    if title.strip() in ("fe", "frontend engineer", "front end engineer"):
        return "relevant" if matched_groups >= 1 else "related"

    # Generic software titles need concrete evidence across at least two stack groups.
    generic_title = any(term in title for term in (
        "developer", "engineer", "trainee"
    ))
    if generic_title and matched_groups >= 2:
        return "relevant"
    if generic_title and matched_groups >= 1:
        return "related"

    return "irrelevant"


def _dedupe_key(job: dict) -> str:
    url = _clean(job.get("application_url") or job.get(
        "source_url")).casefold().split("?")[0].rstrip("/")
    if url:
        return url
    return "|".join([
        _clean(job.get("title")).casefold(),
        _clean(job.get("company")).casefold(),
        _clean(job.get("location")).casefold(),
    ])


def discover_jobs(
    roles: list[str],
    locations: list[str] | None = None,
    limit_per_role: int = 20,
) -> dict:
    """Search both sources, normalize results and apply common filters."""
    roles = [role.strip() for role in (roles or [])
             if isinstance(role, str) and role.strip()]
    locations = [place.strip() for place in (locations or DEFAULT_NCR_LOCATIONS)
                 if isinstance(place, str) and place.strip()]
    if not roles:
        raise ValueError("At least one job role is required")

    raw_by_source: dict[str, list[dict]] = {
        "JobsForce India": [], "Himalayas": []
    }
    source_errors: list[dict] = []

    try:
        raw_by_source["JobsForce India"] = search_jobsforce_jobs(
            roles=roles,
            locations=locations,
            per_page=min(max(limit_per_role, 1), 20),
            pages_per_search=2,
        )
    except Exception as error:
        logger.exception("JobsForce discovery failed")
        source_errors.append(
            {"source": "JobsForce India", "message": str(error)})

    try:
        raw_by_source["Himalayas"] = [
            _normalize_himalayas(job) for job in search_himalayas_jobs(
                roles=roles, locations=locations, limit=min(
                    max(limit_per_role, 1), 50)
            )
        ]
    except Exception as error:
        logger.exception("Himalayas discovery failed")
        source_errors.append({"source": "Himalayas", "message": str(error)})

    raw_jobs = raw_by_source["JobsForce India"] + raw_by_source["Himalayas"]
    filtered: list[dict] = []
    seen: set[str] = set()
    rejected = {"irrelevant_role": 0, "not_full_time": 0, "experience": 0,
                "location": 0, "missing_apply_link": 0, "duplicate": 0}

    for job in raw_jobs:
        relevance = _role_relevance(job, roles)
        if relevance == "irrelevant":
            rejected["irrelevant_role"] += 1
            continue
        job["role_relevance"] = relevance
        if not _is_full_time(job):
            rejected["not_full_time"] += 1
            continue
        if not _experience_is_eligible(job):
            rejected["experience"] += 1
            continue
        if not _location_is_eligible(job, locations):
            rejected["location"] += 1
            continue
        if not job.get("application_url"):
            rejected["missing_apply_link"] += 1
            continue
        key = _dedupe_key(job)
        if key in seen:
            rejected["duplicate"] += 1
            continue
        seen.add(key)
        job["eligibility_warning"] = _eligibility_warning(job)
        filtered.append(job)

    # Rank direct role matches above adjacent roles, then sort by recency.
    filtered.sort(key=lambda item: _clean(
        item.get("posted_date")), reverse=True)
    filtered.sort(key=lambda item: 0 if item.get(
        "role_relevance") == "relevant" else 1)
    source_counts = {
        source: {
            "fetched": len(items),
            "returned": sum(1 for job in filtered if job.get("source") == source),
        }
        for source, items in raw_by_source.items()
    }

    return {
        "total_jobs": len(filtered),
        "jobs": filtered,
        "sources": list(raw_by_source.keys()),
        "source_counts": source_counts,
        "rejected_counts": rejected,
        "filters": {
            "roles": roles,
            "locations": locations,
            "employment_type": "full-time (internships excluded)",
            "experience": "fresher or minimum required experience up to 1 year",
            "work_arrangement": "on-site, hybrid and India-eligible remote",
        },
        "source_errors": source_errors,
        "partial_results": bool(source_errors),
    }
