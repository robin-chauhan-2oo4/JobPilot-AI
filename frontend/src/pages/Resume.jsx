import { useRef, useState } from "react";
import {
  UploadCloud,
  FileText,
  FileCheck2,
  Sparkles,
  LoaderCircle,
  X,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Pencil,
  Save,
  Download,
  Target,
  Search,
  Plus,
} from "lucide-react";
import { analyzeResume, downloadResumeDocx } from "../services/resumeService";
import { useWorkspace } from "../hooks/useWorkspace";

function formatLabel(value) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function ProfileValue({ value }) {
  if (value === null || value === undefined || value === "") {
    return <span className="profile-empty">Not provided</span>;
  }

  if (Array.isArray(value)) {
    if (!value.length) {
      return <span className="profile-empty">Not provided</span>;
    }

    const isPrimitiveList = value.every(
      (item) => typeof item !== "object" || item === null,
    );

    if (isPrimitiveList) {
      return (
        <div className="profile-chips">
          {value.map((item, index) => (
            <span className="profile-chip" key={index}>
              {String(item)}
            </span>
          ))}
        </div>
      );
    }

    return (
      <div className="profile-value-list">
        {value.map((item, index) => (
          <div className="profile-object-card" key={index}>
            <ProfileValue value={item} />
          </div>
        ))}
      </div>
    );
  }

  if (typeof value === "object") {
    return (
      <div className="profile-object">
        {Object.entries(value).map(([key, nestedValue]) => (
          <div className="profile-object-row" key={key}>
            <span className="profile-object-label">{formatLabel(key)}</span>
            <div className="profile-object-value">
              <ProfileValue value={nestedValue} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return <span className="profile-text">{String(value)}</span>;
}

function ResumeEditor({ draft, setDraft, onSave, onCancel }) {
  const [skillInput, setSkillInput] = useState("");

  const updateField = (key, value) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const addSkill = () => {
    const val = skillInput.trim();
    if (!val) return;
    const current = Array.isArray(draft.skills) ? draft.skills : [];
    if (!current.some((s) => s.toLowerCase() === val.toLowerCase())) {
      updateField("skills", [...current, val]);
    }
    setSkillInput("");
  };

  const removeSkill = (idx) => {
    const current = Array.isArray(draft.skills) ? draft.skills : [];
    updateField(
      "skills",
      current.filter((_, i) => i !== idx),
    );
  };

  const updateListItem = (field, index, key, value) => {
    const list = Array.isArray(draft[field]) ? [...draft[field]] : [];
    list[index] = { ...list[index], [key]: value };
    updateField(field, list);
  };

  const updateLinesField = (value) =>
    value
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

  return (
    <div className="resume-editor">
      <div className="editor-grid-2">
        {[
          ["name", "Full name"],
          ["email", "Email"],
          ["phone", "Phone"],
          ["location", "Location"],
          ["linkedin", "LinkedIn URL"],
          ["github", "GitHub URL"],
        ].map(([key, label]) => (
          <label className="editor-field" key={key}>
            <span>{label}</span>
            <input
              value={draft[key] || ""}
              onChange={(e) => updateField(key, e.target.value)}
            />
          </label>
        ))}
      </div>

      <label className="editor-field">
        <span>Professional summary</span>
        <textarea
          rows={4}
          value={draft.summary || ""}
          onChange={(e) => updateField("summary", e.target.value)}
        />
      </label>

      <div className="editor-field">
        <span>Skills</span>
        <div className="profile-chips">
          {(draft.skills || []).map((skill, idx) => (
            <button
              type="button"
              key={`${skill}-${idx}`}
              className="filter-chip active"
              onClick={() => removeSkill(idx)}>
              {skill} <X size={12} />
            </button>
          ))}
        </div>
        <div className="role-add-row">
          <input
            value={skillInput}
            onChange={(e) => setSkillInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addSkill();
              }
            }}
            placeholder="Add skill..."
          />
          <button type="button" className="secondary-button" onClick={addSkill}>
            <Plus size={14} /> Add
          </button>
        </div>
      </div>

      {(draft.experience || []).length > 0 && (
        <div className="editor-section">
          <h4>Experience</h4>
          {draft.experience.map((exp, idx) => (
            <div className="editor-subcard" key={idx}>
              <div className="editor-grid-3">
                <label className="editor-field">
                  <span>Position</span>
                  <input
                    value={exp.position || ""}
                    onChange={(e) =>
                      updateListItem("experience", idx, "position", e.target.value)
                    }
                  />
                </label>
                <label className="editor-field">
                  <span>Company</span>
                  <input
                    value={exp.company || ""}
                    onChange={(e) =>
                      updateListItem("experience", idx, "company", e.target.value)
                    }
                  />
                </label>
                <label className="editor-field">
                  <span>Duration</span>
                  <input
                    value={exp.duration || ""}
                    onChange={(e) =>
                      updateListItem("experience", idx, "duration", e.target.value)
                    }
                  />
                </label>
              </div>
              <label className="editor-field">
                <span>Bullet points (one per line)</span>
                <textarea
                  rows={4}
                  value={(exp.description || []).join("\n")}
                  onChange={(e) =>
                    updateListItem(
                      "experience",
                      idx,
                      "description",
                      updateLinesField(e.target.value),
                    )
                  }
                />
              </label>
            </div>
          ))}
        </div>
      )}

      {(draft.projects || []).length > 0 && (
        <div className="editor-section">
          <h4>Projects</h4>
          {draft.projects.map((proj, idx) => (
            <div className="editor-subcard" key={idx}>
              <div className="editor-grid-2">
                <label className="editor-field">
                  <span>Project name</span>
                  <input
                    value={proj.name || ""}
                    onChange={(e) =>
                      updateListItem("projects", idx, "name", e.target.value)
                    }
                  />
                </label>
                <label className="editor-field">
                  <span>Technologies (comma-separated)</span>
                  <input
                    value={(proj.technologies || []).join(", ")}
                    onChange={(e) =>
                      updateListItem(
                        "projects",
                        idx,
                        "technologies",
                        e.target.value
                          .split(",")
                          .map((t) => t.trim())
                          .filter(Boolean),
                      )
                    }
                  />
                </label>
              </div>
              <label className="editor-field">
                <span>Description bullets (one per line)</span>
                <textarea
                  rows={3}
                  value={(proj.description || []).join("\n")}
                  onChange={(e) =>
                    updateListItem(
                      "projects",
                      idx,
                      "description",
                      updateLinesField(e.target.value),
                    )
                  }
                />
              </label>
            </div>
          ))}
        </div>
      )}

      <div className="editor-grid-2">
        <label className="editor-field">
          <span>Certifications (one per line)</span>
          <textarea
            rows={3}
            value={(draft.certifications || []).join("\n")}
            onChange={(e) =>
              updateField("certifications", updateLinesField(e.target.value))
            }
          />
        </label>
        <label className="editor-field">
          <span>Awards (one per line)</span>
          <textarea
            rows={3}
            value={(draft.awards || []).join("\n")}
            onChange={(e) =>
              updateField("awards", updateLinesField(e.target.value))
            }
          />
        </label>
      </div>

      <div className="editor-actions">
        <button type="button" className="primary-button" onClick={onSave}>
          <Save size={15} /> Save changes
        </button>
        <button type="button" className="secondary-button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function Resume() {
  const fileInputRef = useRef(null);
  const {
    resumeProfile,
    resumeFilename,
    setResumeProfile,
    navigateTo,
    logActivity,
  } = useWorkspace();

  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(null);

  const validateFile = (selectedFile) => {
    if (!selectedFile) return;

    const extension = selectedFile.name.split(".").pop().toLowerCase();

    if (!["pdf", "docx"].includes(extension)) {
      setError("Please upload a PDF or DOCX file.");
      return;
    }

    if (selectedFile.size > 5 * 1024 * 1024) {
      setError("File size cannot exceed 5 MB.");
      return;
    }

    setError("");
    setFile(selectedFile);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    validateFile(event.dataTransfer.files?.[0]);
  };

  const handleAnalyze = async () => {
    if (!file) return;

    setLoading(true);
    setError("");

    try {
      const result = await analyzeResume(file);
      setResumeProfile(result.profile, result.filename || file.name);
      setIsEditing(false);
      logActivity(
        "resume",
        "Resume analyzed",
        result.filename || file.name,
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Resume analysis failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const removeFile = () => {
    setFile(null);
    setError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleClearProfile = () => {
    removeFile();
    setIsEditing(false);
    setDraft(null);
    setResumeProfile(null, "");
  };

  const handleDownloadDocx = async () => {
    if (!resumeProfile) return;
    setDownloading(true);
    setError("");
    try {
      const safeName = (resumeProfile.name || "Resume")
        .trim()
        .replace(/[^a-z0-9]+/gi, "_");
      await downloadResumeDocx(resumeProfile, `${safeName}_Resume.docx`);
      logActivity("tailor", "Exported DOCX resume", `${safeName}_Resume.docx`);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Could not generate DOCX document.",
      );
    } finally {
      setDownloading(false);
    }
  };

  const startEditing = () => {
    setDraft(structuredClone(resumeProfile));
    setIsEditing(true);
  };

  const saveEdits = () => {
    setResumeProfile(draft, resumeFilename);
    setIsEditing(false);
    logActivity("resume", "Updated resume profile", "Manual profile edits saved");
  };

  const preferredFields = [
    "name",
    "email",
    "phone",
    "location",
    "summary",
    "skills",
    "experience",
    "education",
    "projects",
    "linkedin",
    "github",
  ];

  const profileFields = resumeProfile
    ? [
        ...preferredFields.filter((key) =>
          Object.prototype.hasOwnProperty.call(resumeProfile, key),
        ),
        ...Object.keys(resumeProfile).filter(
          (key) => !preferredFields.includes(key),
        ),
      ]
    : [];

  return (
    <div className="resume-page">
      <div className="resume-page-heading">
        <div>
          <div className="eyebrow">YOUR PROFESSIONAL IDENTITY</div>
          <h1>My Resume</h1>
          <p>Let AI understand your experience, skills and potential.</p>
        </div>

        <div className="resume-ai-badge">
          <Sparkles size={16} />
          AI Powered Analysis
        </div>
      </div>

      <div className="resume-upload-layout">
        <section className="section-card resume-upload-card">
          <div className="resume-section-heading">
            <div>
              <h2>Upload your resume</h2>
              <p>
                {resumeProfile
                  ? `Active profile loaded${resumeFilename ? ` from ${resumeFilename}` : ""}. Upload a new file anytime to replace it.`
                  : "Start by sharing your latest professional resume."}
              </p>
            </div>
            <div className="resume-heading-icon">
              <UploadCloud size={21} />
            </div>
          </div>

          <div
            className={`upload-dropzone ${dragging ? "dragging" : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx"
              hidden
              onChange={(event) => validateFile(event.target.files?.[0])}
            />

            <div className="upload-icon">
              <UploadCloud size={29} />
            </div>

            <h3>Drop your resume here</h3>
            <p>or choose a file from your computer</p>

            <button
              className="secondary-button"
              onClick={() => fileInputRef.current?.click()}
              type="button"
              disabled={loading}>
              Browse files
            </button>

            <span className="upload-requirements">
              PDF or DOCX · Maximum 5 MB
            </span>
          </div>

          {file && (
            <div className="selected-file">
              <div className="selected-file-icon">
                <FileText size={21} />
              </div>

              <div className="selected-file-details">
                <strong>{file.name}</strong>
                <span>{(file.size / (1024 * 1024)).toFixed(2)} MB</span>
              </div>

              <button
                className="icon-button"
                onClick={removeFile}
                disabled={loading}
                aria-label="Remove file">
                <X size={18} />
              </button>
            </div>
          )}

          {error && (
            <div className="resume-error">
              <AlertCircle size={17} />
              {error}
            </div>
          )}

          <button
            className="primary-button analyze-button"
            onClick={handleAnalyze}
            disabled={!file || loading}>
            {loading ? (
              <>
                <LoaderCircle className="spin" size={17} />
                Analyzing resume...
              </>
            ) : (
              <>
                <Sparkles size={17} />
                Analyze with AI
              </>
            )}
          </button>

          <div className="privacy-note">
            <CheckCircle2 size={15} />
            Your resume is processed by the JobPilot AI backend and cached
            locally in your workspace.
          </div>
        </section>

        <aside className="resume-info-column">
          <div className="ai-card resume-benefit-card">
            <div className="ai-card-top">
              <div className="ai-spark">
                <Sparkles size={18} />
              </div>
              AI RESUME INTELLIGENCE
            </div>

            <h2>Know what makes your profile stand out.</h2>

            <p>
              Once analyzed, your profile powers AI Role Suggestions,
              evidence-backed Job Matching, and ATS-friendly DOCX Tailoring.
            </p>
          </div>

          <div className="section-card resume-checklist">
            <h3>What we'll analyze</h3>

            {[
              "Professional summary",
              "Technical skills",
              "Work experience",
              "Education & CGPA",
              "Projects and achievements",
            ].map((item) => (
              <div className="checklist-item" key={item}>
                <CheckCircle2 size={16} />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {resumeProfile && (
        <section className="section-card extracted-profile">
          <div className="section-heading extracted-profile-header">
            <div>
              <div className="eyebrow">
                {resumeFilename ? `SOURCE: ${resumeFilename}` : "ACTIVE WORKSPACE PROFILE"}
              </div>
              <h2>Your extracted professional profile</h2>
            </div>

            <div className="extracted-profile-actions">
              <div className="analysis-success">
                <FileCheck2 size={17} />
                Profile ready
              </div>
              {!isEditing && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={startEditing}>
                  <Pencil size={14} /> Edit profile
                </button>
              )}
              <button
                type="button"
                className="secondary-button"
                onClick={handleDownloadDocx}
                disabled={downloading}>
                {downloading ? (
                  <LoaderCircle className="spin" size={14} />
                ) : (
                  <Download size={14} />
                )}
                Download DOCX
              </button>
            </div>
          </div>

          {isEditing && draft ? (
            <ResumeEditor
              draft={draft}
              setDraft={setDraft}
              onSave={saveEdits}
              onCancel={() => setIsEditing(false)}
            />
          ) : (
            <>
              <div className="profile-fields">
                {profileFields.map((key) => (
                  <div className={`profile-field profile-field-${key}`} key={key}>
                    <span>{formatLabel(key)}</span>

                    <div className="profile-field-content">
                      <ProfileValue value={resumeProfile[key]} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="profile-footer-actions">
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => navigateTo("Discover Jobs")}>
                  <Search size={15} />
                  Suggest roles & discover jobs
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => navigateTo("AI Job Match")}>
                  <Target size={15} />
                  Match against a job
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={handleClearProfile}>
                  <RefreshCw size={15} />
                  Clear profile
                </button>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}

export default Resume;
