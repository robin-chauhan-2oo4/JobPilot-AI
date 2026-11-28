
from fastapi import APIRouter

from app.schemas.matching import MatchingRequest, ResumeJobMatch

from app.services.matching_service import analyze_match


router = APIRouter(
    prefix="/api/matching",
    tags=["Matching"]
)


@router.post("/analyze", response_model=ResumeJobMatch)
async def match_resume_with_job(request: MatchingRequest):

    result = analyze_match(
        request.resume,
        request.job
    )

    return result
