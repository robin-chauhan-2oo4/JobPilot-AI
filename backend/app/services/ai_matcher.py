
import json
import logging
import os
import re
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from app.schemas.matching import (
    CategoryScore,
    EligibilityAssessment,
    EvidenceItem,
    OverallMatch,
    RequirementStatus,
    ResumeJobMatch,
)

from app.services.experience_matcher import (
    calculate_total_experience_months,
    calculate_experience_match,
    parse_experience_requirement,
)

from app.schemas.resume import Experience


SKILL_ALIASES = {
    "python3": ["python"],
    "postgres": ["postgresql"],
    "postgresql": ["postgres"],
    "restapi": ["restapis", "restfulapi", "restfulapis"],
}


def skill_matches(requirement: str, candidate_skill: str) -> bool:
    requirement_key = normalize_text(requirement)
    candidate_key = normalize_text(candidate_skill)

    if requirement_key == candidate_key:
        return True

    aliases = SKILL_ALIASES.get(requirement_key, [])

    return candidate_key in aliases


def find_resume_skill(requirement: str, resume: dict) -> str | None:
    """Return the exact skill text from the resume when it matches an alias."""
    resume_skills = resume.get("skills", [])

    if not isinstance(resume_skills, list):
        return None

    for skill in resume_skills:
        if isinstance(skill, str) and skill_matches(requirement, skill):
            return skill.strip()

    return None

# ==================================================
# 1. LOAD ENVIRONMENT VARIABLES
# ==================================================


BASE_DIR = Path(__file__).resolve().parents[1]
load_dotenv(BASE_DIR / ".env")

GEMINI_MODEL = os.getenv("GEMINI_MODEL")

API_KEYS = [
    key.strip()
    for key in os.getenv(
        "GEMINI_API_KEYS",
        os.getenv("GEMINI_API_KEY", ""),
    ).split(",")
    if key.strip()
]


# ==================================================
# 2. GEMINI RESPONSE SCHEMAS
# ==================================================

class RequirementCandidate(BaseModel):
    requirement: str

    requirement_type: Literal[
        "experience",
        "education",
        "skill",
        "other",
    ]

    mandatory: bool = True

    job_quote: str = Field(
        description="Exact quote copied from the job description."
    )


class AIAnalysisResult(BaseModel):
    skills: CategoryScore
    experience: CategoryScore
    education: CategoryScore
    projects: CategoryScore
    responsibilities: CategoryScore

    requirements: list[RequirementCandidate] = Field(
        default_factory=list
    )

    strengths: list[str] = Field(default_factory=list)
    skill_gaps: list[str] = Field(default_factory=list)

    improvement_suggestions: list[str] = Field(
        default_factory=list
    )


# ==================================================
# 3. MATCHING WEIGHTS
# ==================================================

MATCHING_WEIGHTS = {
    "skills": 30,
    "experience": 20,
    "projects": 25,
    "education": 10,
    "responsibilities": 15,
}


# ==================================================
# 4. OVERALL COMPATIBILITY SCORE
# ==================================================

def calculate_overall_score(
    analysis: AIAnalysisResult
) -> float:

    total_weight = 0
    weighted_score = 0

    for category_name, weight in MATCHING_WEIGHTS.items():

        category = getattr(analysis, category_name)

        if category.score is None:
            continue

        weighted_score += category.score * weight
        total_weight += weight

    if total_weight == 0:
        return 0.0

    return round(weighted_score / total_weight, 2)


def generate_recommendation(score: float) -> str:

    if score >= 80:
        return "Strong match"

    elif score >= 65:
        return "Good potential match"

    elif score >= 45:
        return "Partial match"

    return "Low match"


# ==================================================
# 5. COLLECT AND NORMALIZE SOURCE TEXT
# ==================================================

def collect_text_values(data) -> list[str]:

    values = []

    if isinstance(data, dict):

        for value in data.values():
            values.extend(collect_text_values(value))

    elif isinstance(data, list):

        for item in data:
            values.extend(collect_text_values(item))

    elif isinstance(data, str):

        values.append(data)

    return values


def normalize_text(value: str) -> str:

    return re.sub(
        r"[^a-z0-9]+",
        "",
        value.casefold()
    )


# ==================================================
# 6. SKILL EVIDENCE
# ==================================================

def find_resume_evidence(
    category: CategoryScore,
    item: str
) -> list[EvidenceItem]:

    target = normalize_text(item)

    return [
        evidence
        for evidence in category.supporting_evidence
        if evidence.source.strip().casefold() == "resume"
        and normalize_text(evidence.item) == target
    ]


def ensure_skill_evidence(
    analysis: AIAnalysisResult,
    resume: dict
) -> None:

    resume_skills = resume.get("skills", [])

    if not isinstance(resume_skills, list):
        return

    for matched_skill in analysis.skills.matched_items:

        existing_evidence = find_resume_evidence(
            analysis.skills,
            matched_skill
        )

        if existing_evidence:
            continue

        actual_skill = next(
            (
                skill.strip()
                for skill in resume_skills
                if isinstance(skill, str)
                and normalize_text(skill)
                == normalize_text(matched_skill)
            ),
            None
        )

        if actual_skill:

            analysis.skills.supporting_evidence.append(
                EvidenceItem(
                    item=matched_skill,
                    source="resume",
                    section="Skills",
                    quote=actual_skill
                )
            )


# ==================================================
# 7. VALIDATE AI-GENERATED EVIDENCE
# ==================================================

def validate_evidence(
    analysis: AIAnalysisResult,
    resume: dict,
    job: dict
) -> bool:

    source_text = {
        "resume": collect_text_values(resume),
        "job_description": collect_text_values(job)
    }

    resume_experience_text = collect_text_values(
        resume.get("experience", [])
    )

    categories = [
        "skills",
        "experience",
        "education",
        "projects",
        "responsibilities"
    ]

    for category_name in categories:

        category = getattr(analysis, category_name)

        # Validate every evidence quote.
        for evidence in category.supporting_evidence:

            source = evidence.source.strip().casefold()

            if source not in source_text:

                raise ValueError(
                    f"Invalid evidence source in {category_name}: "
                    f"{evidence.source}"
                )

            quote = evidence.quote.strip()

            if not quote:

                raise ValueError(
                    f"Empty evidence quote in {category_name}"
                )

            # First check for an exact quote in one field.
            quote_exists = any(
                quote in text
                for text in source_text[source]
            )

            # FIX:
            # Gemini may combine separate fields, for example:
            # Project name + project description.
            #
            # If the exact quote is not found in one field,
            # compare normalized text across all source fields.
            if not quote_exists:

                combined_source = " ".join(
                    source_text[source]
                )

                normalized_quote = normalize_text(quote)
                normalized_source = normalize_text(
                    combined_source
                )

                quote_exists = (
                    bool(normalized_quote)
                    and normalized_quote in normalized_source
                )

            if not quote_exists:

                raise ValueError(
                    f"Evidence quote not found in {source}: {quote}"
                )

        # Every matched item must have resume evidence.
        for matched_item in category.matched_items:

            matching_evidence = [
                evidence
                for evidence in category.supporting_evidence
                if normalize_text(evidence.item)
                == normalize_text(matched_item)
            ]

            if not matching_evidence:

                raise ValueError(
                    f"Missing evidence for matched item "
                    f"'{matched_item}' in {category_name}"
                )

            has_resume_evidence = any(
                evidence.source.strip().casefold() == "resume"
                for evidence in matching_evidence
            )

            if not has_resume_evidence:

                raise ValueError(
                    f"Matched item '{matched_item}' in "
                    f"{category_name} has no resume evidence"
                )

            # Experience evidence must come from the experience section.
            if category_name == "experience":

                has_experience_evidence = any(
                    evidence.source.strip().casefold() == "resume"
                    and any(
                        evidence.quote.strip() in text
                        for text in resume_experience_text
                    )
                    for evidence in matching_evidence
                )

                if not has_experience_evidence:

                    raise ValueError(
                        f"Experience item '{matched_item}' must be "
                        "supported by the resume experience section"
                    )

    return True


# ==================================================
# 8. ELIGIBILITY ASSESSMENT
# ==================================================


def evaluate_requirement(
    requirement_type: str,
    requirement: str,
    analysis: AIAnalysisResult,
    resume: dict,
    job_quote: str = ""
):
    """Evaluate one mandatory job requirement against the resume."""
    category_name = "skills" if requirement_type == "skill" else requirement_type
    category = getattr(analysis, category_name, None)

    # SKILL REQUIREMENT: verify the actual resume before relying on AI labels.
    if requirement_type == "skill":
        if category is None:
            return (
                "unclear",
                "The skill analysis is unavailable.",
                []
            )

        actual_skill = find_resume_skill(requirement, resume)
        if actual_skill:
            return (
                "met",
                "An equivalent skill is explicitly listed in the resume.",
                [
                    EvidenceItem(
                        item=requirement,
                        source="resume",
                        section="Skills",
                        quote=actual_skill
                    )
                ]
            )

        matched_items = [
            item for item in category.matched_items
            if skill_matches(requirement, item)
        ]
        if matched_items:
            evidence = []
            for matched_item in matched_items:
                evidence.extend(find_resume_evidence(category, matched_item))
            if evidence:
                return (
                    "met",
                    "The resume contains evidence matching this skill.",
                    evidence
                )

        if any(
            skill_matches(requirement, item)
            for item in category.missing_items
        ):
            return (
                "not_met",
                "This required skill was identified as missing.",
                []
            )

        return (
            "unclear",
            "The skill could not be clearly classified from the resume.",
            []
        )

    # EXPERIENCE DURATION is calculated independently of the AI relevance score.
    if requirement_type == "experience":
        experiences = resume.get("experience", [])
        if not isinstance(experiences, list):
            experiences = []

        validated_experiences = [
            Experience.model_validate(item) if isinstance(item, dict) else item
            for item in experiences
        ]
        candidate_months = calculate_total_experience_months(
            validated_experiences
        )
        duration_result = calculate_experience_match(
            candidate_months=candidate_months,
            requirement=requirement
        )

        evidence = []
        if job_quote.strip():
            evidence.append(
                EvidenceItem(
                    item=requirement,
                    source="job_description",
                    section="experience_required",
                    quote=job_quote.strip()
                )
            )

        # Use only actual experience fields as resume evidence.
        for quote in collect_text_values(experiences):
            quote = quote.strip()
            if quote:
                evidence.append(
                    EvidenceItem(
                        item=requirement,
                        source="resume",
                        section="experience",
                        quote=quote
                    )
                )

        status = duration_result["status"]
        if status == "matched":
            return (
                "met",
                f"Candidate has {candidate_months} months of professional experience, within the required range.",
                evidence
            )
        if status == "partial_match":
            minimum = duration_result.get("required_minimum_months", 0)
            return (
                "not_met",
                f"Candidate has {candidate_months} months of experience, below the required minimum of {minimum} months.",
                evidence
            )
        if status == "above_range":
            return (
                "not_met",
                "Candidate experience exceeds the specified experience range.",
                evidence
            )
        if status == "not_required":
            return (
                "met",
                "No mandatory professional experience is required.",
                evidence
            )
        return (
            "unclear",
            "Experience duration could not be verified.",
            evidence
        )

    # Education and other categories still depend on the AI category analysis.
    if category is None or category.score is None:
        return (
            "unclear",
            "Insufficient information to verify this requirement.",
            []
        )

    if requirement_type == "education":
        if category.score >= 80:
            return (
                "met",
                "The qualification requirement is sufficiently aligned.",
                category.supporting_evidence
            )
        if category.score < 40:
            return (
                "not_met",
                "The qualification requirement is not met.",
                category.supporting_evidence
            )
        return (
            "unclear",
            "The qualification is partially aligned and needs human review.",
            category.supporting_evidence
        )

    return (
        "unclear",
        "This requirement needs manual verification.",
        []
    )


def build_eligibility_assessment(
    analysis: AIAnalysisResult,
    resume: dict,
    job: dict
) -> EligibilityAssessment:

    candidates = []
    seen = set()

    job_text = collect_text_values(job)

    def add_candidate(candidate: RequirementCandidate):

        key = (
            candidate.requirement_type,
            normalize_text(candidate.requirement)
        )

        if candidate.requirement.strip() and key not in seen:

            seen.add(key)
            candidates.append(candidate)

    # ----------------------------------------------
    # REQUIRED SKILLS
    # ----------------------------------------------

    required_skills = job.get("required_skills", [])

    if isinstance(required_skills, list):

        for skill in required_skills:

            if isinstance(skill, str) and skill.strip():

                add_candidate(
                    RequirementCandidate(
                        requirement=skill.strip(),
                        requirement_type="skill",
                        mandatory=True,
                        job_quote=skill.strip()
                    )
                )

    # ----------------------------------------------
    # EXPERIENCE AND EDUCATION
    # ----------------------------------------------

    structured_requirements = [
        ("experience_required", "experience"),
        ("education_required", "education")
    ]

    for field_name, requirement_type in structured_requirements:

        value = job.get(field_name)

        if isinstance(value, str) and value.strip():

            add_candidate(
                RequirementCandidate(
                    requirement=value.strip(),
                    requirement_type=requirement_type,
                    mandatory=True,
                    job_quote=value.strip()
                )
            )

    # ----------------------------------------------
    # ADDITIONAL REQUIREMENTS FROM GEMINI
    # ----------------------------------------------

    structured_experience = job.get("experience_required")
    structured_duration = (
        parse_experience_requirement(structured_experience)
        if isinstance(structured_experience, str)
        else None
    )

    for candidate in analysis.requirements:

        quote = candidate.job_quote.strip()

        quote_exists = any(
            quote in text
            for text in job_text
        )

        if not (
            candidate.mandatory
            and quote
            and quote_exists
        ):
            continue

        # Skip duplicate duration requirements.
        if (
            candidate.requirement_type == "experience"
            and structured_duration is not None
        ):
            candidate_duration = parse_experience_requirement(
                candidate.requirement
            )

            same_duration = (
                candidate_duration["minimum_months"]
                == structured_duration["minimum_months"]
                and candidate_duration["maximum_months"]
                == structured_duration["maximum_months"]
            )

            if same_duration:
                continue
                # Skip combined skill requirements already evaluated individually.
        if candidate.requirement_type == "other":
            parts = re.split(
                r"[/,&]| and ", candidate.requirement, flags=re.IGNORECASE)

            required_skill_names = {
                normalize_text(skill)
                for skill in required_skills
                if isinstance(skill, str)
            }

            normalized_parts = [
                normalize_text(part)
                for part in parts
                if normalize_text(part)
            ]

            if (
                normalized_parts
                and all(part in required_skill_names for part in normalized_parts)
            ):
                continue

        add_candidate(candidate)
    # ----------------------------------------------
    # EVALUATE EACH REQUIREMENT
    # ----------------------------------------------

    results = []

    for candidate in candidates:

        status, assessment, evidence = evaluate_requirement(
            requirement_type=candidate.requirement_type,
            requirement=candidate.requirement,
            analysis=analysis,
            resume=resume,
            job_quote=candidate.job_quote
        )

        results.append(
            RequirementStatus(
                requirement=candidate.requirement,
                status=status,
                mandatory=candidate.mandatory,
                assessment=assessment,
                supporting_evidence=evidence
            )
        )

    mandatory = [
        item
        for item in results
        if item.mandatory
    ]

    unmet = [
        item.requirement
        for item in mandatory
        if item.status == "not_met"
    ]

    unclear = [
        item.requirement
        for item in mandatory
        if item.status == "unclear"
    ]

    # ----------------------------------------------
    # FINAL ELIGIBILITY STATUS
    # ----------------------------------------------

    if not mandatory:

        status = "needs_review"

        summary = (
            "No verifiable mandatory requirements were identified. "
            "Review the job description manually."
        )

    elif unmet:

        status = "not_eligible"

        summary = (
            "At least one mandatory requirement is not met. "
            "The compatibility score does not confirm eligibility."
        )

    elif unclear:

        status = "needs_review"

        summary = (
            "Some mandatory requirements could not be verified "
            "from the available resume."
        )

    else:

        status = "eligible"

        summary = (
            "All identified mandatory requirements are supported."
        )

    return EligibilityAssessment(
        status=status,
        summary=summary,
        mandatory_requirements=results,
        unmet_requirements=unmet,
        unclear_requirements=unclear
    )


# ==================================================
# 9. BUILD AI MATCHING PROMPT
# ==================================================

def build_matching_prompt(
    resume: dict,
    job: dict
) -> str:

    # Remove personal contact details before sending to Gemini.
    resume_data = {
        key: value
        for key, value in resume.items()
        if key not in ["email", "phone"]
    }

    input_data = {
        "resume": resume_data,
        "job": job
    }

    return f"""
You are an expert technical recruiter and resume evaluator.

Analyze the candidate's resume against the job description.

Evaluate these five categories:

1. SKILLS

- Compare required and preferred technical skills.
- A skill explicitly listed in resume.skills counts as a skill match.
- A skill demonstrated in a project or professional experience also counts.
- Do not require professional experience for a skill to qualify as a skill match.
- Do not assume a listed skill represents professional experience.
- Every matched skill must have supporting evidence from the resume.
- Do not mark a skill as matched merely because it appears in the job description.
- Use exact skill spelling from the resume where possible.


2. EXPERIENCE

- Evaluate professional experience duration.
- Evaluate relevant professional responsibilities.
- Consider relevance of previous roles.
- Distinguish professional experience from project experience.
- A skill in the skills list cannot prove professional experience.
- Do not count academic projects as professional employment.

STRICT EXPERIENCE EVIDENCE RULES:

- Every matched experience item MUST have evidence from the
  resume's "experience" section.
- Never use the resume summary as evidence for matched experience.
- Never use the skills section as evidence for professional experience.
- The evidence section must be exactly "experience".
- Use the actual company, position, duration or description
  from the professional experience section.
- If professional experience cannot be verified, do not mark
  the requirement as matched.
- Do not confuse the employer's required experience with
  the candidate's actual experience.


3. EDUCATION

- Evaluate qualification level.
- Evaluate field-of-study relevance.

4. PROJECTS

- Evaluate project technologies, complexity and relevance.
- Use project descriptions and technologies as evidence.
- Do not rely only on project names.
- Do not invent project features or technologies.

5. RESPONSIBILITIES

- Compare candidate responsibilities with job responsibilities.
- Mark a responsibility matched only when the resume shows the candidate performed it.
- Do not use job-description text as proof of candidate ability.

MANDATORY REQUIREMENT EXTRACTION:

- Extract additional mandatory requirements explicitly stated in the job description.
- Include experience, education, skills, certifications, work authorization,
  location constraints or other requirements when clearly mandatory.
- Set mandatory=true only when the job description clearly states
  that the requirement is required or essential.
- Do not treat preferred, optional, bonus or nice-to-have criteria as mandatory.
- requirement_type must be experience, education, skill or other.
- job_quote must be copied exactly from the job description.
- Never invent requirements.
- The application separately evaluates required_skills,
  experience_required and education_required.

EVIDENCE RULES:

Every evidence item must contain:
- item
- source
- section
- quote

SOURCE RULES:

- source must be exactly "resume" or "job_description".
- Matched skills must use resume evidence.
- Matched experience must use resume evidence from the professional experience section.
- Matched education must use resume evidence.
- Matched projects must use resume evidence.
- Matched responsibilities must use resume evidence.


QUOTE RULES:

- Every evidence quote must be copied verbatim from one
  individual field in the supplied resume or job description.
- Never paraphrase, summarize, shorten or rewrite a quote.
- Never use ellipses (...) or placeholders to shorten a quote.
- Copy the complete original sentence when using a resume
  experience or project description.
- Do not combine multiple fields into one quote.
- Preserve the original wording and punctuation.
- The item must correspond to the matched_items entry.
- Every matched item must have at least one supporting
  evidence item.
- If an exact quote cannot be provided, do not claim a match.
- Never use a job-description quote to prove candidate ability.


SCORING RULES:

- Return a score between 0 and 100 for each evaluable category.
- If information is insufficient, return null.
- Do not invent skills, experience, education or project details.
- Explain the reasoning behind each category score.
- Put matched items in matched_items.
- Put missing or unmet items in missing_items.
- Keep strengths, skill_gaps and improvement_suggestions factual.
- Do not penalize missing information as if it were a confirmed failure.

IMPORTANT:

A candidate may have a high compatibility score but still fail a mandatory requirement.

Do not calculate the overall score or eligibility status.
Python calculates them separately.

Return data matching the provided response schema.

CANDIDATE RESUME AND JOB DESCRIPTION:

{json.dumps(input_data, indent=2, ensure_ascii=False)}
"""


# ==================================================
# 10. RUN GEMINI MATCHING
# ==================================================

def analyze_resume_job_match(
    resume: dict,
    job: dict
) -> ResumeJobMatch:

    if not GEMINI_MODEL:

        raise RuntimeError(
            "GEMINI_MODEL is missing in .env"
        )

    if not API_KEYS:

        raise RuntimeError(
            "Gemini API key is missing in .env"
        )

    prompt = build_matching_prompt(resume, job)

    response = None
    last_error = None

    # Try configured API keys.
    for api_key in API_KEYS:

        client = genai.Client(api_key=api_key)

        try:

            response = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=AIAnalysisResult,
                    temperature=0.2
                )
            )

            break

        except Exception as error:

            last_error = error

            logging.warning(
                "Gemini matching request failed. "
                "Trying another configured key."
            )

        finally:

            client.close()

    if response is None:

        logging.error(
            "All Gemini matching attempts failed: %s",
            last_error
        )

        raise RuntimeError(
            "Unable to complete AI matching. Please try again later."
        ) from last_error

    # Parse Gemini response.
    if response.parsed is not None:

        analysis = AIAnalysisResult.model_validate(
            response.parsed
        )

    elif response.text:

        analysis = AIAnalysisResult.model_validate_json(
            response.text
        )

    else:

        raise ValueError(
            "Gemini returned an empty response."
        )

    # Add exact evidence for explicitly listed skills.
    ensure_skill_evidence(
        analysis,
        resume
    )

    # Validate all AI-generated evidence.
    validate_evidence(
        analysis,
        resume,
        job
    )

    # Calculate compatibility score in Python.
    overall_score = calculate_overall_score(
        analysis
    )

    recommendation = generate_recommendation(
        overall_score
    )

    summary = (
        f"Candidate compatibility score is "
        f"{overall_score}%. "
        f"Recommendation: {recommendation}."
    )

    # Calculate eligibility separately in Python.
    eligibility = build_eligibility_assessment(
        analysis=analysis,
        resume=resume,
        job=job
    )

    # Return complete matching result.
    return ResumeJobMatch(

        overall=OverallMatch(
            score=overall_score,
            recommendation=recommendation,
            summary=summary
        ),

        eligibility=eligibility,

        skills=analysis.skills,
        experience=analysis.experience,
        education=analysis.education,
        projects=analysis.projects,
        responsibilities=analysis.responsibilities,

        strengths=analysis.strengths,
        skill_gaps=analysis.skill_gaps,
        improvement_suggestions=analysis.improvement_suggestions
    )
