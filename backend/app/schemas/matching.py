
from pydantic import BaseModel, Field

from app.schemas.resume import ResumeProfile
from app.schemas.job import JobDescription


class SkillMatchResult(BaseModel):
    matched_skills: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    total_skills: int = 0
    match_percentage: float = 0.0


class ResumeJobMatch(BaseModel):
    required_skills: SkillMatchResult
    preferred_skills: SkillMatchResult
    experience: ExperienceMatchResult


class MatchingRequest(BaseModel):
    resume: ResumeProfile
    job: JobDescription


class ExperienceMatchResult(BaseModel):
    candidate_experience_months: int
    required_minimum_months: float | None = None
    required_maximum_months: float | None = None
    match_percentage: float | None = None
    status: str
