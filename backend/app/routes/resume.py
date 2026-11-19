
from fastapi import APIRouter, UploadFile, File, HTTPException

import logging

from starlette.concurrency import run_in_threadpool

from app.services.resume_analyzer import analyze_resume

from app.services.resume_parser import extract_resume_text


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
