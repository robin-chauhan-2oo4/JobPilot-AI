

from pydantic import BaseModel, Field


# --------------------------------------------------
# 1. EVIDENCE MODEL
# --------------------------------------------------

class EvidenceItem(BaseModel):
    item: str
    source: str
    section: str
    quote: str


# --------------------------------------------------
# 2. CATEGORY SCORE
# --------------------------------------------------

class CategoryScore(BaseModel):
    score: float | None = Field(default=None, ge=0, le=100)
    assessment: str

    matched_items: list[str] = Field(default_factory=list)
    missing_items: list[str] = Field(default_factory=list)

    supporting_evidence: list[EvidenceItem] = Field(
        default_factory=list
    )


# --------------------------------------------------
# 3. OVERALL MATCH RESULT
# --------------------------------------------------

class OverallMatch(BaseModel):
    score: float = Field(ge=0, le=100)
    recommendation: str
    summary: str


# --------------------------------------------------
# 4. REQUIREMENT STATUS
# --------------------------------------------------

class RequirementStatus(BaseModel):
    requirement: str

    status: str = Field(
        description="met, not_met, or unclear"
    )

    mandatory: bool = True

    assessment: str

    supporting_evidence: list[EvidenceItem] = Field(
        default_factory=list
    )


# --------------------------------------------------
# 5. ELIGIBILITY ASSESSMENT
# --------------------------------------------------

class EligibilityAssessment(BaseModel):

    status: str = Field(
        description="eligible, not_eligible, or needs_review"
    )

    summary: str

    mandatory_requirements: list[RequirementStatus] = Field(
        default_factory=list
    )

    unmet_requirements: list[str] = Field(
        default_factory=list
    )

    unclear_requirements: list[str] = Field(
        default_factory=list
    )


# --------------------------------------------------
# 6. COMPLETE AI MATCHING RESPONSE
# --------------------------------------------------

class ResumeJobMatch(BaseModel):

    overall: OverallMatch

    eligibility: EligibilityAssessment

    skills: CategoryScore
    experience: CategoryScore
    education: CategoryScore
    projects: CategoryScore
    responsibilities: CategoryScore

    strengths: list[str] = Field(default_factory=list)

    skill_gaps: list[str] = Field(default_factory=list)

    improvement_suggestions: list[str] = Field(
        default_factory=list
    )


# --------------------------------------------------
# 7. MATCHING REQUEST
# --------------------------------------------------

class MatchingRequest(BaseModel):
    resume: dict
    job: dict
