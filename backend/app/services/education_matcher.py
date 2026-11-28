
import re

from app.schemas.resume import Education


# --------------------------------------------------
# 1. QUALIFICATION LEVELS
# --------------------------------------------------

QUALIFICATION_LEVELS = {
    "high_school": 1,
    "diploma": 2,
    "bachelors": 3,
    "masters": 4,
    "phd": 5
}


# --------------------------------------------------
# 2. DETECT QUALIFICATION LEVEL
# --------------------------------------------------

def detect_qualification_level(education: str):

    text = education.casefold()

    if any(term in text for term in [
        "phd", "ph.d", "doctorate", "doctoral"
    ]):
        return "phd"

    if any(term in text for term in [
        "master", "m.tech", "m.e.", "mba", "mca",
        "m.sc", "msc", "m.com"
    ]):
        return "masters"

    if any(term in text for term in [
        "bachelor", "b.tech", "btech", "b.e.",
        "b.e ", "b.sc", "bsc", "bca", "b.com",
        "undergraduate", "graduation"
    ]):
        return "bachelors"

    if "diploma" in text:
        return "diploma"

    if any(term in text for term in [
        "high school", "12th", "higher secondary"
    ]):
        return "high_school"

    return None


# --------------------------------------------------
# 3. DETECT FIELD OF STUDY
# --------------------------------------------------

FIELD_GROUPS = {
    "technology": [
        "computer science",
        "computer engineering",
        "information technology",
        "information systems",
        "software engineering",
        "artificial intelligence",
        "machine learning",
        "data science",
        "cyber security",
        "cybersecurity",
        "information security",
        "computer applications",
        "ai & ml",
        "ai and ml"
    ],

    "electronics": [
        "electronics",
        "electrical engineering",
        "electronics and communication",
        "electrical and electronics"
    ],

    "mechanical": [
        "mechanical engineering",
        "automobile engineering"
    ],

    "civil": [
        "civil engineering"
    ],

    "business": [
        "business administration",
        "management",
        "commerce",
        "accounting",
        "finance",
        "marketing"
    ]
}


def detect_field(education: str):

    text = education.casefold()

    for field_group, keywords in FIELD_GROUPS.items():

        for keyword in keywords:

            if keyword in text:
                return field_group

    return None


# --------------------------------------------------
# 4. COMPARE QUALIFICATION LEVELS
# --------------------------------------------------

def compare_qualification(candidate: str, required: str) -> str:

    candidate_level = detect_qualification_level(candidate)
    required_level = detect_qualification_level(required)

    if candidate_level is None or required_level is None:
        return "unknown"

    candidate_rank = QUALIFICATION_LEVELS[candidate_level]
    required_rank = QUALIFICATION_LEVELS[required_level]

    if candidate_rank >= required_rank:
        return "matched"

    return "partial_match"


# --------------------------------------------------
# 5. COMPARE EDUCATION FIELDS
# --------------------------------------------------

def compare_education_field(candidate: str, required: str) -> str:

    required_field = detect_field(required)

    # Job does not specify a particular field
    if required_field is None:
        return "not_required"

    candidate_field = detect_field(candidate)

    if candidate_field is None:
        return "unknown"

    if candidate_field == required_field:
        return "matched"

    return "not_matched"


# --------------------------------------------------
# 6. EVALUATE ONE EDUCATION ENTRY
# --------------------------------------------------

def evaluate_education(candidate: Education, requirement: str) -> dict:

    candidate_details = f"{candidate.degree} {candidate.institution}"

    qualification_status = compare_qualification(
        candidate_details,
        requirement
    )

    field_status = compare_education_field(
        candidate_details,
        requirement
    )

    if qualification_status == "unknown":
        status = "unknown"

    elif field_status == "unknown":
        status = "unknown"

    elif (
        qualification_status == "matched"
        and field_status in ["matched", "not_required"]
    ):
        status = "matched"

    elif (
        qualification_status == "partial_match"
        and field_status in ["matched", "not_required"]
    ):
        status = "partial_match"

    elif (
        qualification_status == "matched"
        and field_status == "not_matched"
    ):
        status = "partial_match"

    else:
        status = "not_matched"

    scores = {
        "matched": 100.0,
        "partial_match": 50.0,
        "not_matched": 0.0,
        "unknown": None
    }

    return {
        "candidate_degree": candidate.degree,
        "qualification_status": qualification_status,
        "field_status": field_status,
        "match_percentage": scores[status],
        "status": status
    }


# --------------------------------------------------
# 7. MATCH ALL CANDIDATE EDUCATION ENTRIES
# --------------------------------------------------

def analyze_education_match(
    candidate_education: list[Education],
    requirement: str
) -> dict:

    if not requirement or not requirement.strip():

        return {
            "match_percentage": None,
            "status": "unknown",
            "message": "Job education requirement not specified"
        }

    if not candidate_education:

        return {
            "match_percentage": None,
            "status": "unknown",
            "message": "Candidate education not available"
        }

    results = []

    for education in candidate_education:

        result = evaluate_education(education, requirement)

        if result["status"] != "unknown":
            results.append(result)

    if not results:

        return {
            "match_percentage": None,
            "status": "unknown",
            "message": "Education could not be evaluated"
        }

    # Select the best matching qualification
    best_match = max(
        results,
        key=lambda result: result["match_percentage"]
    )

    return best_match
