
import re
from datetime import date

from app.schemas.resume import Experience


# --------------------------------------------------
# 1. EXPERIENCE CONVERSION
# --------------------------------------------------

def years_to_months(years: float) -> int:
    return round(years * 12)


def months_to_years(months: int) -> float:
    return round(months / 12, 2)


# --------------------------------------------------
# 2. PARSE JOB EXPERIENCE REQUIREMENT
# --------------------------------------------------

def parse_experience_requirement(requirement: str) -> dict:

    text = requirement.lower().strip()

    # Empty or missing requirement
    if not text:
        return {
            "minimum_months": None,
            "maximum_months": None,
            "is_required": None
        }

    # No experience required
    if any(word in text for word in ["fresher", "no experience"]):
        return {
            "minimum_months": 0,
            "maximum_months": 0,
            "is_required": False
        }

    # Experience is preferred, not mandatory
    if "preferred" in text:
        return {
            "minimum_months": 0,
            "maximum_months": None,
            "is_required": False
        }

    # Match ranges: 1-2 years, 6-12 months, 1 to 2 years
    range_match = re.search(
        r"(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*"
        r"(\d+(?:\.\d+)?)\s*(years?|yrs?|months?|mos?)",
        text
    )

    if range_match:
        first = float(range_match.group(1))
        second = float(range_match.group(2))
        unit = range_match.group(3)

        if unit.startswith(("year", "yr")):
            first = years_to_months(first)
            second = years_to_months(second)

        return {
            "minimum_months": min(first, second),
            "maximum_months": max(first, second),
            "is_required": True
        }

    # Match minimum requirements:
    # 2+ years, 2 years or more, at least 2 years, minimum 2 years
    minimum_match = re.search(
        r"(?:at least|minimum|min\.?)?\s*"
        r"(\d+(?:\.\d+)?)\s*"
        r"(?:\+|or more)?\s*"
        r"(years?|yrs?|months?|mos?)",
        text
    )

    if minimum_match:
        value = float(minimum_match.group(1))
        unit = minimum_match.group(2)

        if unit.startswith(("year", "yr")):
            value = years_to_months(value)

        return {
            "minimum_months": value,
            "maximum_months": None,
            "is_required": True
        }

    # Requirement could not be understood
    return {
        "minimum_months": None,
        "maximum_months": None,
        "is_required": None
    }


# --------------------------------------------------
# 3. CALCULATE EXPERIENCE MATCH
# --------------------------------------------------

def calculate_experience_match(
    candidate_months: int,
    requirement: str
) -> dict:

    parsed = parse_experience_requirement(requirement)

    minimum = parsed["minimum_months"]
    maximum = parsed["maximum_months"]

    # Unknown requirement
    if minimum is None:
        return {
            "candidate_experience_months": candidate_months,
            "match_percentage": None,
            "status": "unknown"
        }

    # Experience is not mandatory
    if not parsed["is_required"]:
        return {
            "candidate_experience_months": candidate_months,
            "match_percentage": 100.0,
            "status": "not_required"
        }

    # Calculate percentage
    if minimum == 0:
        percentage = 100.0
    else:
        percentage = min(
            (candidate_months / minimum) * 100,
            100
        )

    # Determine matching status
    if candidate_months < minimum:
        status = "partial_match"

    elif maximum is not None and candidate_months > maximum:
        status = "above_range"

    else:
        status = "matched"

    return {
        "candidate_experience_months": candidate_months,
        "required_minimum_months": minimum,
        "required_maximum_months": maximum,
        "match_percentage": round(percentage, 2),
        "status": status
    }


# --------------------------------------------------
# 4. MONTH NAME MAPPING
# --------------------------------------------------

MONTH_NAMES = {
    "jan": 1, "january": 1,
    "feb": 2, "february": 2,
    "mar": 3, "march": 3,
    "apr": 4, "april": 4,
    "may": 5,
    "jun": 6, "june": 6,
    "jul": 7, "july": 7,
    "aug": 8, "august": 8,
    "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10,
    "nov": 11, "november": 11,
    "dec": 12, "december": 12
}


# --------------------------------------------------
# 5. CONVERT DATE INTO MONTH INDEX
# --------------------------------------------------

def date_to_month_index(value: str) -> int:

    value = value.strip()

    # Format: 2026
    if value.isdigit():
        year = int(value)
        month = 1

    # Format: Jan 2026
    else:
        parts = value.split()

        if len(parts) != 2:
            raise ValueError("Invalid date format")

        month_name = parts[0].lower()

        if month_name not in MONTH_NAMES:
            raise ValueError("Invalid month name")

        month = MONTH_NAMES[month_name]
        year = int(parts[1])

    return year * 12 + month - 1


# --------------------------------------------------
# 6. PARSE RESUME EXPERIENCE DURATION
# --------------------------------------------------

def parse_duration(duration: str):

    duration = duration.strip()

    # Match date ranges:
    # Jan 2026 - Jul 2026
    # January 2025 - Present
    # 2024 - 2025

    pattern = (
        r"([A-Za-z]+\s+\d{4}|\d{4})"
        r"\s*[-–—]\s*"
        r"(Present|Current|Now|[A-Za-z]+\s+\d{4}|\d{4})"
    )

    match = re.search(pattern, duration, re.IGNORECASE)

    if match:

        start_text, end_text = match.groups()

        start = date_to_month_index(start_text)

        if end_text.lower() in ["present", "current", "now"]:

            today = date.today()

            end = today.year * 12 + today.month - 1

        else:
            end = date_to_month_index(end_text)

        if end < start:
            return None

        return start, end

    # Match explicit durations:
    # 6 months
    # 1 year
    # 1 year 6 months

    years = re.search(
        r"(\d+(?:\.\d+)?)\s*(?:years?|yrs?)",
        duration,
        re.IGNORECASE
    )

    months = re.search(
        r"(\d+)\s*(?:months?|mos?)",
        duration,
        re.IGNORECASE
    )

    if years or months:

        total_months = 0

        if years:
            total_months += round(float(years.group(1)) * 12)

        if months:
            total_months += int(months.group(1))

        return total_months

    # Unknown duration format
    return None


# --------------------------------------------------
# 7. CALCULATE TOTAL CANDIDATE EXPERIENCE
# --------------------------------------------------

def calculate_total_experience_months(
    experiences: list[Experience]
) -> int:

    intervals = []
    standalone_months = 0

    for experience in experiences:

        parsed = parse_duration(experience.duration)

        if parsed is None:
            continue

        # Date range returns a tuple
        if isinstance(parsed, tuple):
            intervals.append(parsed)

        # Explicit duration returns an integer
        else:
            standalone_months += parsed

    # Sort date ranges by start month
    intervals.sort()

    total_months = standalone_months

    if not intervals:
        return total_months

    current_start, current_end = intervals[0]

    # Merge overlapping date ranges
    for start, end in intervals[1:]:

        if start <= current_end:

            current_end = max(current_end, end)

        else:

            total_months += current_end - current_start

            current_start = start
            current_end = end

    # Add the final date range
    total_months += current_end - current_start

    return total_months
