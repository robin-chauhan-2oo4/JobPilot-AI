import {
  CheckCircle2,
  RefreshCw,
  Trash2,
  X,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { useWorkspace } from "../hooks/useWorkspace";

export function WorkspaceModal({ mode, onClose }) {
  const {
    backendHealth,
    recheckBackendHealth,
    resumeProfile,
    resumeFilename,
    savedJobs,
    clearWorkspace,
  } = useWorkspace();

  if (!mode) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="eyebrow">JOBPILOT AI WORKSPACE</div>
            <h2>{mode === "settings" ? "Workspace Settings" : "Help & Workflow Guide"}</h2>
          </div>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>

        {mode === "settings" ? (
          <div className="modal-body-stack">
            <div className="modal-info-row">
              <div>
                <strong>Backend API connection</strong>
                <p>
                  Endpoint:{" "}
                  <code>
                    {import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"}
                  </code>
                </p>
              </div>
              <div className="modal-status-actions">
                <span
                  className={`health-badge ${
                    backendHealth === "connected"
                      ? "ok"
                      : backendHealth === "offline"
                        ? "down"
                        : ""
                  }`}>
                  {backendHealth === "connected" ? (
                    <CheckCircle2 size={14} />
                  ) : (
                    <AlertCircle size={14} />
                  )}
                  {backendHealth === "connected"
                    ? "Connected"
                    : backendHealth === "offline"
                      ? "Offline"
                      : "Checking..."}
                </span>
                <button
                  className="secondary-button"
                  onClick={recheckBackendHealth}>
                  <RefreshCw size={13} /> Retry
                </button>
              </div>
            </div>

            <div className="modal-info-row">
              <div>
                <strong>Cached local workspace</strong>
                <p>
                  {resumeProfile
                    ? `Active resume: ${resumeProfile.name || resumeFilename || "Loaded"}`
                    : "No resume cached locally."}{" "}
                  · {savedJobs.length} saved jobs on backend SQLite.
                </p>
              </div>
              <button
                className="danger-button"
                onClick={() => {
                  clearWorkspace();
                  onClose();
                }}>
                <Trash2 size={14} /> Clear local cache
              </button>
            </div>
          </div>
        ) : (
          <div className="modal-body-stack">
            <div className="guide-step">
              <div className="guide-step-num">1</div>
              <div>
                <strong>My Resume</strong>
                <p>
                  Upload your PDF or DOCX resume. AI extracts structured fields
                  you can edit and save to your workspace.
                </p>
              </div>
            </div>
            <div className="guide-step">
              <div className="guide-step-num">2</div>
              <div>
                <strong>Discover Jobs & Saved Jobs</strong>
                <p>
                  Get AI role suggestions from your resume, search live fresher
                  openings, or paste any job description to analyze and store in
                  SQLite.
                </p>
              </div>
            </div>
            <div className="guide-step">
              <div className="guide-step-num">3</div>
              <div>
                <strong>AI Job Match</strong>
                <p>
                  Evaluate your resume against a saved or pasted job with
                  evidence-backed scores, eligibility checks, and skill gaps.
                </p>
              </div>
            </div>
            <div className="guide-step">
              <div className="guide-step-num">4</div>
              <div>
                <strong>Resume Tailoring & DOCX Export</strong>
                <p>
                  Generate an ATS-optimized version of your resume for a saved
                  job and download a formatted Word (.docx) file.
                </p>
              </div>
            </div>
            <div className="modal-tip-note">
              <Sparkles size={15} />
              <span>
                Note: Your analyzed resume and match reports stay in browser
                storage, while analyzed jobs persist in the backend database.
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
