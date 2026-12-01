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
} from "lucide-react";
import { analyzeResume } from "../services/resumeService";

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

function Resume() {
  const fileInputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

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
    setProfile(null);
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
    setProfile(null);

    try {
      const result = await analyzeResume(file);
      setProfile(result.profile);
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
    setProfile(null);
    setError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const displayValue = (value) => {
    if (value === null || value === undefined || value === "") {
      return "Not provided";
    }

    if (Array.isArray(value)) {
      return value.length ?
          value
            .map((item) =>
              typeof item === "object" ? JSON.stringify(item) : String(item),
            )
            .join(", ")
        : "Not provided";
    }

    if (typeof value === "object") {
      return JSON.stringify(value, null, 2);
    }

    return String(value);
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

  const profileFields =
    profile ?
      [
        ...preferredFields.filter((key) =>
          Object.prototype.hasOwnProperty.call(profile, key),
        ),
        ...Object.keys(profile).filter((key) => !preferredFields.includes(key)),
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
              <p>Start by sharing your latest professional resume.</p>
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
            {loading ?
              <>
                <LoaderCircle className="spin" size={17} />
                Analyzing resume...
              </>
            : <>
                <Sparkles size={17} />
                Analyze with AI
              </>
            }
          </button>

          <div className="privacy-note">
            <CheckCircle2 size={15} />
            Your resume is processed by the JobPilot AI backend.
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
              Understand your professional profile and discover opportunities to
              improve your resume.
            </p>
          </div>

          <div className="section-card resume-checklist">
            <h3>What we'll analyze</h3>

            {[
              "Professional summary",
              "Technical skills",
              "Work experience",
              "Education",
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

      {profile && (
        <section className="section-card extracted-profile">
          <div className="section-heading">
            <div>
              <div className="eyebrow">AI ANALYSIS COMPLETE</div>
              <h2>Your extracted professional profile</h2>
            </div>

            <div className="analysis-success">
              <FileCheck2 size={17} />
              Successfully analyzed
            </div>
          </div>

          <div className="profile-fields">
            {profileFields.map((key) => (
              <div className={`profile-field profile-field-${key}`} key={key}>
                <span>
                  {key
                    .replace(/_/g, " ")
                    .replace(/\b\w/g, (c) => c.toUpperCase())}
                </span>

                <div className="profile-field-content">
                  <ProfileValue value={profile[key]} />
                </div>
              </div>
            ))}
          </div>

          <button className="secondary-button" onClick={removeFile}>
            <RefreshCw size={15} />
            Analyze another resume
          </button>
        </section>
      )}
    </div>
  );
}

export default Resume;
