
from app.schemas.resume import ResumeProfile
from app.schemas.job import JobDescription


def normalize_skill(skill: str) -> str:
    """Normalize skill names for case-insensitive comparison."""
    return " ".join(skill.casefold().split())


def compare_skills(resume_skills: list[str], job_skills: list[str]) -> dict:

    resume_skill_set = {
        normalize_skill(skill)
        for skill in resume_skills
    }

    matched_skills = []
    missing_skills = []

    for skill in job_skills:

        if normalize_skill(skill) in resume_skill_set:
            matched_skills.append(skill)
        else:
            missing_skills.append(skill)

    total_skills = len(job_skills)

    match_percentage = (
        round((len(matched_skills) / total_skills) * 100, 2)
        if total_skills > 0
        else 0
    )

    return {
        "matched_skills": matched_skills,
        "missing_skills": missing_skills,
        "total_skills": total_skills,
        "match_percentage": match_percentage
    }


def analyze_match(
    resume: ResumeProfile,
    job: JobDescription
) -> dict:

    required_match = compare_skills(
        resume.skills,
        job.required_skills
    )

    preferred_match = compare_skills(
        resume.skills,
        job.preferred_skills
    )

    return {
        "required_skills": required_match,
        "preferred_skills": preferred_match
    }
