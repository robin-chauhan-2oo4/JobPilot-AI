
import api from "./api";

export const analyzeResume = async (file) => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await api.post("/api/resume/analyze", formData);

  return response.data;
};

export const uploadResume = async (file) => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await api.post("/api/resume/upload", formData);

  return response.data;
};
