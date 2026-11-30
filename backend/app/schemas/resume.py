
from pydantic import BaseModel, Field


class Experience(BaseModel):
    company: str = ""
    position: str = ""
    duration: str = ""
    description: list[str] = Field(default_factory=list)


class Education(BaseModel):
    institution: str = ""
    degree: str = ""
    year: str = ""
    cgpa: str = ""


class Project(BaseModel):
    name: str = ""
    description: list[str] = Field(default_factory=list)
    technologies: list[str] = Field(default_factory=list)


class ResumeProfile(BaseModel):
    name: str = ""
    email: str = ""
    phone: str = ""
    location: str = ""
    linkedin: str = ""
    github: str = ""
    summary: str = ""

    skills: list[str] = Field(default_factory=list)

    experience: list[Experience] = Field(default_factory=list)
    education: list[Education] = Field(default_factory=list)
    projects: list[Project] = Field(default_factory=list)

    certifications: list[str] = Field(default_factory=list)
    awards: list[str] = Field(default_factory=list)
