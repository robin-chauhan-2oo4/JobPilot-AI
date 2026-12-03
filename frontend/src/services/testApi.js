
import api from "./api";

export const checkBackendHealth = async () => {
  const response = await api.get("/api/job/saved");
  return response.data;
};
