
import logging

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from app.services.job_analyzer import analyze_job_description
from app.database import save_job, get_saved_jobs

from app.schemas.job_search import RoleSuggestionRequest
from app.services.role_suggester import suggest_job_roles

from app.schemas.job_search import JobSearchRequest
from app.services.job_discovery import build_job_search_links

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


@router.post("/suggest-roles")
async def suggest_roles(request: RoleSuggestionRequest):

    try:
        result = await run_in_threadpool(
            suggest_job_roles,
            request.resume
        )

        return {
            "message": "Job roles suggested successfully",
            "total_roles": len(result.suggested_roles),
            "suggested_roles": [
                role.model_dump()
                for role in result.suggested_roles
            ]
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:
        logging.exception("Job role suggestion failed")

        raise HTTPException(
            status_code=502,
            detail="Could not generate job role suggestions."
        ) from error


@router.post("/search-links")
async def generate_job_search_links(request: JobSearchRequest):

    try:
        links = build_job_search_links(
            request.roles,
            request.locations
        )

        return {
            "message": "Job search links generated successfully",
            "total_searches": len(links),
            "searches": links
        }

    except Exception as error:
        logging.exception("Job search link generation failed")

        raise HTTPException(
            status_code=500,
            detail="Could not generate job search links."
        ) from error
