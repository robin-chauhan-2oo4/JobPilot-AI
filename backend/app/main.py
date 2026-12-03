import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes import resume
from app.routes import job
from app.routes import matching


app = FastAPI(
    title="JobPilot AI",
    description="AI-powered job search and resume tailoring assistant",
    version="1.0.0"
)


# CORS Configuration
frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        frontend_url,
    ],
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
