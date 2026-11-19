
from app.routes import resume
from fastapi import FastAPI

app = FastAPI(
    title="JobPilot AI",
    description="AI-powered job search and resume tailoring assistant",
    version="1.0.0"
)

app.include_router(resume.router)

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
