
import api from "./api";

export const discoverJobs = async (roles, locations, options = {}) => {
  const response = await api.post("/api/job/discover", {
    roles,
    locations,
    ...options,
  });

  return response.data;
};

export const getSavedJobs = async () => {
  const response = await api.get("/api/job/saved");
  return response.data;
};

export const analyzeAndSaveJob = async (jobDescription, sourceUrl = null) => {
  const response = await api.post("/api/job/analyze", {
    job_description: jobDescription,
    source_url: sourceUrl || null,
  });

  return response.data;
};

export const suggestJobRoles = async (resume) => {
  const response = await api.post("/api/job/suggest-roles", {
    resume,
  });

  return response.data;
};

export const getJobSearchLinks = async (roles, locations) => {
  const response = await api.post("/api/job/search-links", {
    roles,
    locations,
  });

  return response.data;
};

export const analyzeJobMatch = async (resume, job) => {
  const response = await api.post("/api/matching/analyze", {
    resume,
    job,
  });

  return response.data;
};
