
from fastapi import APIRouter, HTTPException
import logging
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from app.services.job_analyzer import analyze_job_description

router = APIRouter(prefix="/api/job", tags=["Job"])


class JobDescriptionRequest(BaseModel):
    job_description: str = Field(min_length=50)


@router.post("/analyze")
async def analyze_job(request: JobDescriptionRequest):

    try:
        result = await run_in_threadpool(
            analyze_job_description,
            request.job_description
        )

        return {
            "message": "Job description analyzed successfully",
            "job": result.model_dump()
        }

    except Exception:
        logging.exception("Job description analysis failed")

    raise HTTPException(
        status_code=502,
        detail="Job description analysis failed. Please try again."
    )
