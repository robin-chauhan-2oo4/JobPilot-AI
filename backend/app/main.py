
from fastapi import FastAPI

from app.routes import resume
from app.routes import job
from app.routes import matching


app = FastAPI(
    title="JobPilot AI",
    description="AI-powered job search and resume tailoring assistant",
    version="1.0.0"
)


# Register API routers
app.include_router(resume.router)
app.include_router(job.router)
app.include_router(matching.router)


@app.get("/")
def home():
    return {
        "message": "Welcome to JobPilot AI",
        "status": "running"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "JobPilot AI Backend"
    }
