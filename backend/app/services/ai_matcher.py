import json
import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from app.schemas.matching import (
    CategoryScore,
    EvidenceItem,
    OverallMatch,
    ResumeJobMatch
)


# --------------------------------------------------
# 1. LOAD ENVIRONMENT VARIABLES
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env")

GEMINI_MODEL = os.getenv("GEMINI_MODEL")

API_KEYS = [
    key.strip()
    for key in os.getenv(
        "GEMINI_API_KEYS",
        os.getenv("GEMINI_API_KEY", "")
    ).split(",")
    if key.strip()
]


# --------------------------------------------------
# 2. AI RESPONSE SCHEMA
# --------------------------------------------------

class AIAnalysisResult(BaseModel):
    skills: CategoryScore
    experience: CategoryScore
    education: CategoryScore
    projects: CategoryScore
    responsibilities: CategoryScore

    strengths: list[str] = Field(default_factory=list)
    skill_gaps: list[str] = Field(default_factory=list)
    improvement_suggestions: list[str] = Field(default_factory=list)


# --------------------------------------------------
# 3. MATCHING WEIGHTS
# --------------------------------------------------

MATCHING_WEIGHTS = {
    "skills": 30,
    "experience": 20,
    "projects": 25,
    "education": 10,
    "responsibilities": 15
}


# --------------------------------------------------
# 4. CALCULATE OVERALL COMPATIBILITY
# --------------------------------------------------

def calculate_overall_score(analysis: AIAnalysisResult) -> float:
    total_weight = 0
    weighted_score = 0

    for category_name, weight in MATCHING_WEIGHTS.items():
        category_result = getattr(analysis, category_name)

        if category_result.score is None:
            continue

        weighted_score += category_result.score * weight
        total_weight += weight

    if total_weight == 0:
        return 0.0

    return round(weighted_score / total_weight, 2)


# --------------------------------------------------
# 5. GENERATE RECOMMENDATION
# --------------------------------------------------

def generate_recommendation(score: float) -> str:
    if score >= 80:
        return "Strong match"
    elif score >= 65:
        return "Good potential match"
    elif score >= 45:
        return "Partial match"

    return "Low match"


# --------------------------------------------------
# 6. COLLECT TEXT FROM SOURCE DATA
# --------------------------------------------------

def collect_text_values(data) -> list[str]:
    """Recursively collect string values from dictionaries and lists."""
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


# --------------------------------------------------
# 7. ADD EVIDENCE FOR EXPLICITLY LISTED SKILLS
# --------------------------------------------------

def ensure_skill_evidence(
    analysis: AIAnalysisResult,
    resume: dict
) -> None:
    """
    If Gemini marks a skill as matched and that skill is explicitly
    present in resume.skills, add evidence using the exact resume text.

    This does not create evidence for skills that are not listed.
    """
    resume_skills = resume.get("skills", [])

    if not isinstance(resume_skills, list):
        return

    for matched_skill in analysis.skills.matched_items:
        normalized_match = matched_skill.strip().casefold()

        # Do not add duplicate resume evidence.
        already_has_resume_evidence = any(
            evidence.item.strip().casefold() == normalized_match
            and evidence.source.strip().casefold() == "resume"
            for evidence in analysis.skills.supporting_evidence
        )

        if already_has_resume_evidence:
            continue

        # Only use a skill that actually exists in resume.skills.
        actual_skill = next(
            (
                skill.strip()
                for skill in resume_skills
                if isinstance(skill, str)
                and skill.strip().casefold() == normalized_match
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


# --------------------------------------------------
# 8. VALIDATE AI-GENERATED EVIDENCE
# --------------------------------------------------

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
        evidence_items = category.supporting_evidence

        # A. Validate every evidence quote against its declared source.
        for evidence in evidence_items:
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

            quote_exists = any(
                quote in text
                for text in source_text[source]
            )

            if not quote_exists:
                raise ValueError(
                    f"Evidence quote not found in {source}: {quote}"
                )

        # B. Every matched item must have corresponding resume evidence.
        for matched_item in category.matched_items:
            normalized_item = matched_item.strip().casefold()

            matching_evidence = [
                evidence
                for evidence in evidence_items
                if evidence.item.strip().casefold() == normalized_item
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

            # C. Experience evidence must come from resume.experience,
            # not merely from resume.skills or another resume section.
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
                        f"supported by the resume's experience section"
                    )

    return True


# --------------------------------------------------
# 9. BUILD AI PROMPT
# --------------------------------------------------

def build_matching_prompt(resume: dict, job: dict) -> str:
    # Remove personal contact details before sending data to Gemini.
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

Compare required and preferred technical skills.
Identify matched and missing skills.

SKILL MATCHING RULES:

- A skill explicitly listed in the resume's skills section counts
  as a skill match.
- A skill demonstrated in a project also counts as a skill match.
- A skill demonstrated in professional experience also counts
  as a skill match.
- Do not require professional experience for a skill to qualify
  as a skill match.
- Do not assume a listed skill represents professional experience.
- Every matched skill must have supporting evidence from the resume.
- Do not mark a skill as matched merely because it appears
  in the job description.
- Use the exact skill spelling from the resume where possible.
- If a matched skill appears in resume.skills, cite that exact
  skill string as evidence.

2. EXPERIENCE

Evaluate professional experience against job requirements.

Consider:
- Total professional experience duration.
- Relevant professional responsibilities.
- Relevance of previous roles.
- Required versus actual experience.

Distinguish professional experience from project experience.

A skill appearing only in the resume's skills list cannot be used
as proof of professional experience.

Do not count academic projects as professional employment.

3. EDUCATION

Evaluate qualification level and relevance of the candidate's
field of study to the job requirements.

4. PROJECTS

Evaluate project technologies, complexity and relevance to the job.
Consider practical experience demonstrated through projects.
Do not invent project features or technologies.

5. RESPONSIBILITIES

Compare the candidate's professional and project responsibilities
against the job responsibilities.

A responsibility can be marked as matched only when the resume
contains evidence that the candidate performed that activity.

Do not use job-description text as proof that the candidate
performed a responsibility.

EVIDENCE RULES:

Every supporting evidence item must contain:
- item
- source
- section
- quote

SOURCE RULES:

- source must be exactly "resume" or "job_description".
- For matched skills, use resume evidence.
- For matched experience, use resume evidence from the
  professional experience section.
- For matched education, use resume evidence.
- For matched projects, use resume evidence.
- For matched responsibilities, use resume evidence.
- For missing requirements, use job-description evidence
  where appropriate.

QUOTE RULES:

- Copy quotes exactly from the supplied source.
- Never invent, paraphrase or reconstruct a supporting quote.
- Do not use a job-description quote to prove a candidate's ability.
- Every matched item must have at least one supporting evidence item.
- The evidence item's item field must exactly match its corresponding
  matched_items entry.
- If evidence does not exist, do not claim a match.

SCORING RULES:

- Return a score between 0 and 100 for each evaluable category.
- If information is insufficient, return null for that category's score.
- Do not invent skills, experience, education or project details.
- Do not assume a skill exists merely because it is related to another.
- Explain the reasoning behind every category score.
- Put matched items in matched_items.
- Put missing or unmet items in missing_items.
- Keep strengths, skill gaps and improvement suggestions factual.
- Do not penalize missing information as if it were a confirmed failure.

IMPORTANT DISTINCTION:

A candidate may have a skill listed in their resume without
having professional experience using that skill.

Count the listed skill as a skill match, but evaluate professional
experience separately.

Return data matching the provided response schema.

CANDIDATE RESUME AND JOB DESCRIPTION:

{json.dumps(input_data, indent=2, ensure_ascii=False)}
"""


# --------------------------------------------------
# 10. RUN GEMINI MATCHING
# --------------------------------------------------

def analyze_resume_job_match(
    resume: dict,
    job: dict
) -> ResumeJobMatch:

    if not GEMINI_MODEL:
        raise RuntimeError("GEMINI_MODEL is missing in .env")

    if not API_KEYS:
        raise RuntimeError("Gemini API key is missing in .env")

    prompt = build_matching_prompt(resume, job)

    response = None
    last_error = None

    # Try configured API keys if a Gemini request fails.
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

    if response is None:
        logging.error(
            "All Gemini matching attempts failed: %s",
            last_error
        )
        raise RuntimeError(
            "Unable to complete AI matching. Please try again later."
        ) from last_error

    # Parse Gemini's structured response.
    if response.parsed is not None:
        analysis = AIAnalysisResult.model_validate(response.parsed)

    elif response.text:
        analysis = AIAnalysisResult.model_validate_json(response.text)

    else:
        raise ValueError("Gemini returned an empty response.")

    # Add exact evidence for matched skills explicitly listed
    # in resume.skills when Gemini omitted that evidence.
    ensure_skill_evidence(
        analysis,
        resume
    )

    # Validate evidence before accepting the analysis.
    validate_evidence(
        analysis,
        resume,
        job
    )

    # Calculate overall score in Python.
    overall_score = calculate_overall_score(analysis)

    recommendation = generate_recommendation(overall_score)

    summary = (
        f"Candidate compatibility score is "
        f"{overall_score}%. Recommendation: {recommendation}."
    )

    return ResumeJobMatch(
        overall=OverallMatch(
            score=overall_score,
            recommendation=recommendation,
            summary=summary
        ),
        skills=analysis.skills,
        experience=analysis.experience,
        education=analysis.education,
        projects=analysis.projects,
        responsibilities=analysis.responsibilities,
        strengths=analysis.strengths,
        skill_gaps=analysis.skill_gaps,
        improvement_suggestions=analysis.improvement_suggestions
    )
