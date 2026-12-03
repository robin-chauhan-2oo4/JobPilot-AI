
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes import resume, job, matching

app = FastAPI(
    title="JobPilot AI",
    description="AI-powered job search and resume tailoring assistant",
    version="1.0.0"
)

# CORS Configuration
frontend_url = os.getenv(
    "FRONTEND_URL",
    "https://jobpilot-ai-dusky-xi.vercel.app"
)

allowed_origins = [
    frontend_url.rstrip("/"),
    "http://localhost:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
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
