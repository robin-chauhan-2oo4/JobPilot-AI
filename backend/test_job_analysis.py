
from app.services.himalayas_client import search_himalayas_jobs
from app.services.job_analyzer import analyze_job_description

jobs = search_himalayas_jobs(
    roles=["Software Engineer"],
    locations=["India"]
)

if not jobs:
    print("No jobs found")
    raise SystemExit

job = next(
    (item for item in jobs if item["company"] == "Akamai Technologies"),
    None
)

if not job:
    print("Akamai job not found")
    raise SystemExit

print("Analyzing:", job["title"])
print("Company:", job["company"])

result = analyze_job_description(job["description"])

print("\nExtracted job information:")
print(result.model_dump_json(indent=2))
