
import os
import tempfile

from starlette.background import BackgroundTask
from fastapi.responses import FileResponse

from app.schemas.resume import ResumeProfile
from app.services.document_generator import generate_resume_docx
from fastapi import APIRouter, UploadFile, File, HTTPException

import logging

from starlette.concurrency import run_in_threadpool

from app.services.resume_analyzer import analyze_resume

from app.services.resume_parser import extract_resume_text

from app.schemas.tailoring import ResumeTailoringRequest
from app.services.resume_tailor import tailor_resume
from app.database import get_job_by_id


router = APIRouter(
    prefix="/api/resume",
    tags=["Resume"]
)


@router.post("/upload")
async def upload_resume(file: UploadFile = File(...)):

    allowed_extensions = ["pdf", "docx"]

    filename = file.filename or ""

    extension = filename.lower().rsplit(".", 1)[-1]

    if "." not in filename or extension not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail="Only PDF and DOCX files are supported"
        )

    file_content = await file.read()

    if len(file_content) == 0:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty"
        )

    if len(file_content) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=400,
            detail="File size cannot exceed 5 MB"
        )

    try:
        extracted_text = extract_resume_text(
            filename,
            file_content
        )

        if not extracted_text.strip():
            raise HTTPException(
                status_code=400,
                detail="No readable text found in resume"
            )

        return {
            "filename": filename,
            "message": "Resume uploaded successfully",
            "character_count": len(extracted_text),
            "extracted_text": extracted_text
        }

    except HTTPException:
        raise

    except Exception:
        logging.exception("Resume analysis failed")

    raise HTTPException(
        status_code=502,
        detail="Resume analysis failed. Check backend logs."
    )


@router.post("/analyze")
async def analyze_uploaded_resume(file: UploadFile = File(...)):

    allowed_extensions = ["pdf", "docx"]

    filename = file.filename or ""

    if "." not in filename:
        raise HTTPException(
            status_code=400,
            detail="Invalid filename"
        )

    extension = filename.lower().rsplit(".", 1)[-1]

    if extension not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail="Only PDF and DOCX files are supported"
        )

    file_content = await file.read()

    if not file_content:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty"
        )

    if len(file_content) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=400,
            detail="File size cannot exceed 5 MB"
        )

    try:
        extracted_text = extract_resume_text(
            filename,
            file_content
        )

        if not extracted_text.strip():
            raise HTTPException(
                status_code=400,
                detail="No readable text found in resume"
            )

        profile = await run_in_threadpool(
            analyze_resume,
            extracted_text
        )

        return {
            "message": "Resume analyzed successfully",
            "filename": filename,
            "profile": profile.model_dump()
        }

    except HTTPException:
        raise

    except ValueError as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )

    except Exception:
        logging.exception("Resume analysis failed")

    raise HTTPException(
        status_code=502,
        detail="Resume analysis failed. Check backend logs."
    )


@router.post("/tailor")
async def tailor_candidate_resume(request: ResumeTailoringRequest):

    try:
        saved_job = await run_in_threadpool(
            get_job_by_id,
            request.job_id
        )

        if saved_job is None:
            raise HTTPException(
                status_code=404,
                detail="Saved job not found."
            )

        # Extract the actual resume profile
        resume_data = request.resume

        if isinstance(resume_data, dict) and "profile" in resume_data:
            resume_data = resume_data["profile"]

        # Convert Pydantic model to dictionary if needed
        if hasattr(resume_data, "model_dump"):
            resume_data = resume_data.model_dump()

        print("Resume fields:", resume_data.keys())
        print("LinkedIn:", resume_data.get("linkedin"))
        print("GitHub:", resume_data.get("github"))

        tailored_resume = await run_in_threadpool(
            tailor_resume,
            resume_data,
            saved_job["extracted_data"]
        )

        return {
            "message": "Resume tailored successfully",
            "job_id": request.job_id,
            "tailored_resume": tailored_resume.model_dump()
        }

    except HTTPException:
        raise

    except Exception as error:
        logging.exception("Resume tailoring failed")
        raise HTTPException(
            status_code=502,
            detail="Resume tailoring failed. Please try again."
        ) from error


@router.post("/generate-docx")
async def generate_docx(resume: ResumeProfile):

    if not resume.name and not resume.summary and not resume.skills:
        raise HTTPException(
            status_code=422,
            detail="Resume data is empty. Please provide a valid ResumeProfile."
        )

    temp_file = tempfile.NamedTemporaryFile(
        suffix=".docx",
        delete=False
    )

    output_path = temp_file.name
    temp_file.close()

    try:
        await run_in_threadpool(
            generate_resume_docx,
            resume.model_dump(),
            output_path
        )

        return FileResponse(
            path=output_path,
            filename="Tailored_Resume.docx",
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            background=BackgroundTask(os.unlink, output_path)
        )

    except Exception as error:
        if os.path.exists(output_path):
            os.unlink(output_path)

        logging.exception("DOCX generation failed")

        raise HTTPException(
            status_code=500,
            detail="Could not generate resume document."
        ) from error
