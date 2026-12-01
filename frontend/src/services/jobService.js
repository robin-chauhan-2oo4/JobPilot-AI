
import api from "./api";

export const discoverJobs = async (roles, locations) => {
  const response = await api.post("/api/job/discover", {
    roles,
    locations,
  });

  return response.data;
};

export const getSavedJobs = async () => {
  const response = await api.get("/api/job/saved");
  return response.data;
};
