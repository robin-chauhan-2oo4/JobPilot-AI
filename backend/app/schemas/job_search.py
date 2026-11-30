
from pydantic import BaseModel, Field, field_validator


class RoleSuggestionRequest(BaseModel):
    resume: dict


class SuggestedRole(BaseModel):
    role_title: str
    reason: str
    matching_skills: list[str] = Field(default_factory=list)


class RoleSuggestionResponse(BaseModel):
    suggested_roles: list[SuggestedRole]


class JobSearchRequest(BaseModel):
    roles: list[str] = Field(min_length=1)
    locations: list[str] = Field(min_length=1)
    experience_level: str = "Fresher"
    employment_type: str = "Full-time"
    work_arrangement: str = "All"

    @field_validator("roles", "locations")
    @classmethod
    def clean_values(cls, values):
        cleaned = list(dict.fromkeys(
            value.strip() for value in values if value.strip()
        ))

        if not cleaned:
            raise ValueError("At least one value is required")

        return cleaned
