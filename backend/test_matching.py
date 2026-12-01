
import json

from app.services.himalayas_client import search_himalayas_jobs
from app.services.job_analyzer import analyze_job_description
from app.services.matching_service import analyze_match


# 1. Load your analyzed resume profile
with open("resume_test.json", "r", encoding="utf-8") as file:
    resume = json.load(file)


# 2. Fetch the Akamai job
jobs = search_himalayas_jobs(
    roles=["Software Engineer"],
    locations=["India"]
)

job = next(
    (
        item for item in jobs
        if item["company"] == "Akamai Technologies"
    ),
    None
)

if not job:
    raise ValueError("Akamai job not found")


# 3. Analyze the job description
analyzed_job = analyze_job_description(
    job["description"]
)

job_data = analyzed_job.model_dump()


# 4. Preserve original job information
job_data.update({
    "company": job["company"],
    "title": job["title"],
    "description": job["description"],
    "source": job["source"],
    "application_url": job["application_url"],
    "location_restrictions": job["location_restrictions"],
    "employment_type": job["employment_type"],
    "posted_date": job["posted_date"]
})


# 5. Run existing AI matching engine
print("\nRunning resume-job matching...")

result = analyze_match(
    resume=resume,
    job=job_data
)


# 6. Display matching results
print("\n========== MATCHING RESULTS ==========")

print(result.model_dump_json(indent=2))

# Save results for later inspection
with open("matching_result.json", "w", encoding="utf-8") as file:
    file.write(result.model_dump_json(indent=2))

print("\nResults saved to matching_result.json")
