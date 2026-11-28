

import logging

from fastapi import APIRouter, HTTPException
from starlette.concurrency import run_in_threadpool

from app.schemas.matching import MatchingRequest, ResumeJobMatch
from app.services.matching_service import analyze_match


router = APIRouter(
    prefix="/api/matching",
    tags=["Matching"]
)


# --------------------------------------------------
# AI-POWERED RESUME-JOB MATCHING
# --------------------------------------------------

@router.post("/analyze", response_model=ResumeJobMatch)
async def match_resume_with_job(request: MatchingRequest):

    try:

        # Run the synchronous Gemini call in a thread pool
        result = await run_in_threadpool(
            analyze_match,
            request.resume,
            request.job
        )

        return result

    except Exception as error:

        logging.exception("Resume-job AI matching failed")

        raise HTTPException(
            status_code=502,
            detail="AI matching failed. Please try again later."
        ) from error
