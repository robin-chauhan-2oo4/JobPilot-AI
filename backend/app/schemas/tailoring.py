
from pydantic import BaseModel, Field


class ResumeTailoringRequest(BaseModel):
    resume: dict
    job_id: int = Field(gt=0)
