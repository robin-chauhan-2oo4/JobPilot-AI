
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

export const tailorResume = async (resume, jobId) => {
  const response = await api.post("/api/resume/tailor", {
    resume,
    job_id: jobId,
  });

  return response.data;
};

export const generateResumeDocx = async (resumeProfile) => {
  const response = await api.post("/api/resume/generate-docx", resumeProfile, {
    responseType: "blob",
  });

  return response.data;
};

export const downloadResumeDocx = async (
  resumeProfile,
  filename = "Tailored_Resume.docx",
) => {
  const blob = await generateResumeDocx(resumeProfile);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};
