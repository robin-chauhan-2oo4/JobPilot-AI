
import logging

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from app.services.job_analyzer import analyze_job_description
from app.database import save_job, get_saved_jobs

router = APIRouter(prefix="/api/job", tags=["Job"])


class JobDescriptionRequest(BaseModel):
    job_description: str = Field(min_length=50)
    source_url: str | None = None


@router.post("/analyze")
async def analyze_job(request: JobDescriptionRequest):

    try:
        # Step 1: Analyze job description using Gemini
        result = await run_in_threadpool(
            analyze_job_description,
            request.job_description
        )

        job_data = result.model_dump()

        # Step 2: Save analyzed job in SQLite
        job_id = await run_in_threadpool(
            save_job,
            request.job_description,
            job_data,
            request.source_url
        )

        return {
            "message": "Job analyzed and saved successfully",
            "job_id": job_id,
            "job": job_data
        }

    except Exception as error:
        logging.exception("Job analysis or saving failed")

        raise HTTPException(
            status_code=502,
            detail="Job analysis or saving failed. Please try again."
        ) from error


@router.get("/saved")
async def get_all_saved_jobs():
    try:
        jobs = await run_in_threadpool(get_saved_jobs)

        return {
            "total_jobs": len(jobs),
            "jobs": jobs
        }

    except Exception as error:
        logging.exception("Failed to retrieve saved jobs")
        raise HTTPException(
            status_code=500,
            detail="Could not retrieve saved jobs."
        ) from error
