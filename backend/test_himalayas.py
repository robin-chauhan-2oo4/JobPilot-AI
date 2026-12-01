
from app.services.himalayas_client import search_himalayas_jobs

roles = ["Software Engineer", "Junior Full-Stack Developer"]
locations = ["Faridabad", "Delhi", "Gurugram", "Noida"]

jobs = search_himalayas_jobs(roles, locations)

print("Total jobs found:", len(jobs))

for job in jobs:
    print("\n------------------------------")
    print("Title:", job["title"])
    print("Company:", job["company"])
    print("Application:", job["application_url"])
    print("Source:", job["source"])
