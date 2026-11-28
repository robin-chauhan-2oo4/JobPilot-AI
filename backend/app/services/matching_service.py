
# from app.schemas.resume import ResumeProfile
# from app.schemas.job import JobDescription

# from app.services.experience_matcher import (
#     calculate_total_experience_months,
#     calculate_experience_match
# )

# from app.services.education_matcher import analyze_education_match


# # --------------------------------------------------
# # 1. NORMALIZE SKILLS
# # --------------------------------------------------

# def normalize_skill(skill: str) -> str:
#     return " ".join(skill.casefold().split())


# # --------------------------------------------------
# # 2. COMPARE SKILLS
# # --------------------------------------------------

# def compare_skills(resume_skills: list[str], job_skills: list[str]) -> dict:

#     resume_skill_set = {
#         normalize_skill(skill) for skill in resume_skills
#     }

#     matched_skills = []
#     missing_skills = []

#     for skill in job_skills:

#         if normalize_skill(skill) in resume_skill_set:
#             matched_skills.append(skill)
#         else:
#             missing_skills.append(skill)

#     total_skills = len(job_skills)

#     match_percentage = (
#         round((len(matched_skills) / total_skills) * 100, 2)
#         if total_skills > 0 else 0
#     )

#     return {
#         "matched_skills": matched_skills,
#         "missing_skills": missing_skills,
#         "total_skills": total_skills,
#         "match_percentage": match_percentage
#     }


# # --------------------------------------------------
# # 3. ANALYZE COMPLETE RESUME-JOB MATCH
# # --------------------------------------------------

# def analyze_match(resume: ResumeProfile, job: JobDescription) -> dict:

#     # 1. Compare required skills
#     required_match = compare_skills(
#         resume.skills,
#         job.required_skills
#     )

#     # 2. Compare preferred skills
#     preferred_match = compare_skills(
#         resume.skills,
#         job.preferred_skills
#     )

#     # 3. Calculate candidate's total experience
#     candidate_months = calculate_total_experience_months(
#         resume.experience
#     )

#     # 4. Compare candidate experience with job requirement
#     experience_match = calculate_experience_match(
#         candidate_months,
#         job.experience_required
#     )

#     # 5. Compare candidate education with job requirement
#     education_match = analyze_education_match(
#         resume.education,
#         job.education_required
#     )

#     # 6. Return complete matching analysis
#     return {
#         "required_skills": required_match,
#         "preferred_skills": preferred_match,
#         "experience": experience_match,
#         "education": education_match
#     }


from app.services.ai_matcher import analyze_resume_job_match


# --------------------------------------------------
# AI-POWERED RESUME-JOB MATCHING
# --------------------------------------------------

def analyze_match(resume: dict, job: dict):

    # Resume and job are already Python dictionaries.
    # Send them directly to the Gemini matching engine.

    result = analyze_resume_job_match(
        resume=resume,
        job=job
    )

    return result
