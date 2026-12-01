import { useEffect, useMemo, useRef, useState } from "react";
import {
  Target,
  Sparkles,
  CheckCircle2,
  XCircle,
  HelpCircle,
  AlertCircle,
  LoaderCircle,
  WandSparkles,
  UploadCloud,
  FileUser,
  ChevronDown,
  ChevronUp,
  Bookmark,
  ShieldCheck,
  ShieldAlert,
  Lightbulb,
} from "lucide-react";
import { analyzeAndSaveJob, analyzeJobMatch } from "../services/jobService";
import { analyzeResume } from "../services/resumeService";
import { useWorkspace } from "../hooks/useWorkspace";

const CATEGORY_META = [
  { key: "skills", label: "Skills", weight: "30%" },
  { key: "projects", label: "Projects", weight: "25%" },
  { key: "experience", label: "Experience", weight: "20%" },
  { key: "responsibilities", label: "Responsibilities", weight: "15%" },
  { key: "education", label: "Education", weight: "10%" },
];

function getEligibilityBadge(status) {
  switch (status) {
    case "eligible":
      return {
        label: "Eligible",
        className: "elig-eligible",
        Icon: ShieldCheck,
      };
    case "not_eligible":
      return {
        label: "Not Eligible",
        className: "elig-not-eligible",
        Icon: ShieldAlert,
      };
    default:
      return {
        label: "Needs Review",
        className: "elig-review",
        Icon: HelpCircle,
      };
  }
}

function getRequirementBadge(status) {
  switch (status) {
    case "met":
      return { label: "Met", className: "req-met", Icon: CheckCircle2 };
    case "not_met":
      return { label: "Not Met", className: "req-not-met", Icon: XCircle };
    default:
      return { label: "Unclear", className: "req-unclear", Icon: HelpCircle };
  }
}

function EvidenceList({ evidence }) {
  if (!Array.isArray(evidence) || evidence.length === 0) return null;

  return (
    <div className="evidence-list">
      {evidence.map((ev, idx) => (
        <div className="evidence-item" key={idx}>
          <span className="evidence-source">
            {ev.source} · {ev.section}
          </span>
          <p>“{ev.quote}”</p>
        </div>
      ))}
    </div>
  );
}

function CategoryBreakdownCard({ label, weight, category }) {
  const [showEvidence, setShowEvidence] = useState(false);

  if (!category) return null;

  const scoreValue =
    category.score !== null && category.score !== undefined
      ? Math.round(category.score)
      : null;

  return (
    <article className="section-card match-category-card">
      <div className="match-cat-top">
        <div>
          <div className="eyebrow">WEIGHT {weight}</div>
          <h3>{label}</h3>
        </div>
        <div className="match-cat-score">
          {scoreValue !== null ? `${scoreValue}%` : "N/A"}
        </div>
      </div>

      {scoreValue !== null && (
        <div className="progress-track" style={{ marginBottom: 12 }}>
          <span style={{ width: `${scoreValue}%` }} />
        </div>
      )}

      <p className="match-cat-assessment">{category.assessment}</p>

      <div className="match-items-columns">
        <div>
          <span className="match-items-label ok">Matched</span>
          {category.matched_items?.length > 0 ? (
            <div className="profile-chips">
              {category.matched_items.map((item, idx) => (
                <span className="match-chip met" key={idx}>
                  {item}
                </span>
              ))}
            </div>
          ) : (
            <span className="profile-empty">None identified</span>
          )}
        </div>

        <div>
          <span className="match-items-label miss">Missing</span>
          {category.missing_items?.length > 0 ? (
            <div className="profile-chips">
              {category.missing_items.map((item, idx) => (
                <span className="match-chip missing" key={idx}>
                  {item}
                </span>
              ))}
            </div>
          ) : (
            <span className="profile-empty">None</span>
          )}
        </div>
      </div>

      {category.supporting_evidence?.length > 0 && (
        <div className="evidence-toggle-wrap">
          <button
            type="button"
            className="text-button"
            onClick={() => setShowEvidence((prev) => !prev)}>
            {showEvidence ? "Hide" : "Show"} supporting evidence (
            {category.supporting_evidence.length})
            {showEvidence ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
          {showEvidence && <EvidenceList evidence={category.supporting_evidence} />}
        </div>
      )}
    </article>
  );
}

function JobMatch() {
  const fileInputRef = useRef(null);
  const {
    resumeProfile,
    resumeFilename,
    setResumeProfile,
    savedJobs,
    refreshSavedJobs,
    selectedJobId,
    setSelectedJobId,
    lastMatch,
    setLastMatch,
    navigateTo,
    logActivity,
  } = useWorkspace();

  const [jobMode, setJobMode] = useState(
    savedJobs.length > 0 ? "saved" : "paste",
  );
  const [jdText, setJdText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [error, setError] = useState("");
  const [expandedReqIdx, setExpandedReqIdx] = useState(null);

  useEffect(() => {
    if (
      savedJobs.length > 0 &&
      !savedJobs.some((job) => job.id === selectedJobId)
    ) {
      setSelectedJobId(savedJobs[0].id);
    }
  }, [savedJobs, selectedJobId, setSelectedJobId]);

  const selectedSavedJob = useMemo(
    () => savedJobs.find((job) => job.id === selectedJobId) || null,
    [savedJobs, selectedJobId],
  );

  const handleQuickResumeUpload = async (file) => {
    if (!file) return;
    setUploadingResume(true);
    setError("");
    try {
      const result = await analyzeResume(file);
      setResumeProfile(result.profile, result.filename || file.name);
      logActivity(
        "resume",
        "Resume analyzed",
        result.filename || file.name,
      );
    } catch (err) {
      setError(
        err.response?.data?.detail || "Could not analyze uploaded resume.",
      );
    } finally {
      setUploadingResume(false);
    }
  };

  const handleRunMatch = async () => {
    if (!resumeProfile) {
      setError("Please upload or load a resume before running AI Job Match.");
      return;
    }

    setError("");
    setLoading(true);
    setExpandedReqIdx(null);

    try {
      let targetJobId = selectedSavedJob?.id || null;
      let targetJobData = selectedSavedJob?.extracted_data || null;
      let targetTitle =
        selectedSavedJob?.job_title || targetJobData?.job_title || "Target Role";
      let targetCompany =
        selectedSavedJob?.company || targetJobData?.company || "";

      if (jobMode === "paste") {
        const trimmed = jdText.trim();
        if (trimmed.length < 50) {
          setError(
            `Please paste at least 50 characters for the job description (currently ${trimmed.length}).`,
          );
          setLoading(false);
          return;
        }
        const savedRes = await analyzeAndSaveJob(
          trimmed,
          sourceUrl.trim() || null,
        );
        await refreshSavedJobs();
        targetJobId = savedRes.job_id;
        targetJobData = savedRes.job;
        targetTitle = savedRes.job?.job_title || "Analyzed Job";
        targetCompany = savedRes.job?.company || "";
        setSelectedJobId(targetJobId);
        setJobMode("saved");
      } else if (!targetJobData) {
        setError("Please select a saved job or paste a job description.");
        setLoading(false);
        return;
      }

      const matchResult = await analyzeJobMatch(resumeProfile, targetJobData);

      setLastMatch({
        jobId: targetJobId,
        jobTitle: targetTitle,
        company: targetCompany,
        result: matchResult,
        matchedAt: new Date().toISOString(),
      });

      logActivity(
        "match",
        `Matched ${Math.round(matchResult.overall?.score || 0)}% — ${targetTitle}`,
        targetCompany || matchResult.overall?.recommendation || "AI evaluation",
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "AI matching failed. Please verify the backend is running and try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const report = lastMatch?.result || null;
  const eligBadge = report
    ? getEligibilityBadge(report.eligibility?.status)
    : null;

  return (
    <div className="match-page">
      <div className="discover-heading">
        <div>
          <div className="eyebrow">EVIDENCE-BACKED EVALUATION</div>
          <h1>AI Job Match</h1>
          <p>
            Measure resume compatibility, verify mandatory eligibility
            requirements, and inspect exact supporting quotes.
          </p>
        </div>
      </div>

      <section className="match-setup-grid">
        {/* RESUME SOURCE */}
        <article className="section-card match-input-card">
          <div className="match-card-title">
            <FileUser size={18} />
            <h2>1. Candidate resume</h2>
          </div>

          {resumeProfile ? (
            <div className="active-resume-summary">
              <div>
                <strong>{resumeProfile.name || "Resume loaded"}</strong>
                <span>
                  {resumeFilename || "Workspace profile"} ·{" "}
                  {resumeProfile.skills?.length || 0} skills ·{" "}
                  {resumeProfile.experience?.length || 0} experience ·{" "}
                  {resumeProfile.projects?.length || 0} projects
                </span>
              </div>
              <div className="inline-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => navigateTo("My Resume")}>
                  View / Edit
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={uploadingResume}
                  onClick={() => fileInputRef.current?.click()}>
                  {uploadingResume ? "Uploading..." : "Replace file"}
                </button>
              </div>
            </div>
          ) : (
            <div className="empty-inline-box">
              <p>No resume is currently loaded in your workspace.</p>
              <div className="inline-actions">
                <button
                  type="button"
                  className="primary-button"
                  disabled={uploadingResume}
                  onClick={() => fileInputRef.current?.click()}>
                  {uploadingResume ? (
                    <LoaderCircle className="spin" size={15} />
                  ) : (
                    <UploadCloud size={15} />
                  )}
                  Upload PDF / DOCX
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => navigateTo("My Resume")}>
                  Go to My Resume
                </button>
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx"
            hidden
            onChange={(e) => handleQuickResumeUpload(e.target.files?.[0])}
          />
        </article>

        {/* JOB SOURCE */}
        <article className="section-card match-input-card">
          <div className="match-card-title-row">
            <div className="match-card-title">
              <Bookmark size={18} />
              <h2>2. Target job</h2>
            </div>

            <div className="segmented-toggle">
              <button
                type="button"
                className={jobMode === "saved" ? "active" : ""}
                onClick={() => setJobMode("saved")}>
                Saved Jobs ({savedJobs.length})
              </button>
              <button
                type="button"
                className={jobMode === "paste" ? "active" : ""}
                onClick={() => setJobMode("paste")}>
                Paste New JD
              </button>
            </div>
          </div>

          {jobMode === "saved" ? (
            savedJobs.length > 0 ? (
              <div className="editor-field">
                <span>Select a saved job from SQLite</span>
                <select
                  className="workspace-select"
                  value={selectedSavedJob?.id || ""}
                  onChange={(e) => setSelectedJobId(Number(e.target.value))}>
                  {savedJobs.map((job) => (
                    <option key={job.id} value={job.id}>
                      #{job.id} — {job.job_title || job.extracted_data?.job_title || "Untitled"}{" "}
                      ({job.company || job.extracted_data?.company || "Company N/A"})
                    </option>
                  ))}
                </select>
                {selectedSavedJob && (
                  <small className="filter-hint">
                    Required skills:{" "}
                    {(selectedSavedJob.extracted_data?.required_skills || [])
                      .slice(0, 6)
                      .join(", ") || "None extracted"}
                  </small>
                )}
              </div>
            ) : (
              <div className="empty-inline-box">
                <p>No saved jobs found yet. Switch to "Paste New JD" to analyze one.</p>
              </div>
            )
          ) : (
            <div className="jd-form">
              <label className="editor-field">
                <span>Paste job description (min 50 chars — will be saved automatically)</span>
                <textarea
                  rows={4}
                  value={jdText}
                  onChange={(e) => setJdText(e.target.value)}
                  placeholder="Paste full job description..."
                />
              </label>
              <label className="editor-field">
                <span>Source URL (optional)</span>
                <input
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://..."
                />
              </label>
            </div>
          )}
        </article>
      </section>

      {error && (
        <div className="discover-error">
          <AlertCircle size={17} /> {error}
        </div>
      )}

      <div className="match-run-bar">
        <button
          type="button"
          className="primary-button"
          disabled={loading || !resumeProfile}
          onClick={handleRunMatch}>
          {loading ? (
            <>
              <LoaderCircle className="spin" size={17} />
              Running AI Match & Eligibility Check...
            </>
          ) : (
            <>
              <Target size={17} />
              Analyze Resume–Job Match
            </>
          )}
        </button>
      </div>

      {report && (
        <div className="match-results-stack">
          {/* OVERALL + ELIGIBILITY */}
          <section className="match-hero-grid">
            <article className="section-card match-overall-card">
              <div className="eyebrow">
                {lastMatch.jobTitle}
                {lastMatch.company ? ` · ${lastMatch.company}` : ""}
              </div>
              <div className="resume-content">
                <div
                  className="score-ring"
                  style={{
                    background: `conic-gradient(var(--cyan) 0 ${Math.round(report.overall.score)}%, #263847 ${Math.round(report.overall.score)}% 100%)`,
                  }}>
                  <div className="score-ring-inner">
                    <strong>{Math.round(report.overall.score)}</strong>
                    <span>%</span>
                  </div>
                </div>
                <div className="resume-info">
                  <div className="match-recommendation-pill">
                    <Sparkles size={14} /> {report.overall.recommendation}
                  </div>
                  <h3>Overall compatibility</h3>
                  <p>{report.overall.summary}</p>
                  {lastMatch.jobId && (
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() =>
                        navigateTo("Resume Tailoring", {
                          jobId: lastMatch.jobId,
                        })
                      }>
                      <WandSparkles size={15} />
                      Tailor resume for this job
                    </button>
                  )}
                </div>
              </div>
            </article>

            {eligBadge && (
              <article className="section-card match-eligibility-card">
                <div className="section-heading" style={{ marginBottom: 12 }}>
                  <div>
                    <div className="eyebrow">MANDATORY CHECK</div>
                    <h2>Eligibility assessment</h2>
                  </div>
                  <span className={`elig-badge ${eligBadge.className}`}>
                    <eligBadge.Icon size={14} />
                    {eligBadge.label}
                  </span>
                </div>

                <p className="match-elig-summary">
                  {report.eligibility?.summary}
                </p>

                <div className="elig-counts">
                  <span>
                    Unmet:{" "}
                    <strong>
                      {report.eligibility?.unmet_requirements?.length || 0}
                    </strong>
                  </span>
                  <span>
                    Unclear:{" "}
                    <strong>
                      {report.eligibility?.unclear_requirements?.length || 0}
                    </strong>
                  </span>
                  <span>
                    Checked:{" "}
                    <strong>
                      {report.eligibility?.mandatory_requirements?.length || 0}
                    </strong>
                  </span>
                </div>
              </article>
            )}
          </section>

          {/* MANDATORY REQUIREMENTS */}
          {report.eligibility?.mandatory_requirements?.length > 0 && (
            <section className="section-card">
              <div className="section-heading" style={{ marginBottom: 16 }}>
                <div>
                  <div className="eyebrow">REQUIREMENT VERIFICATION</div>
                  <h2>Mandatory requirements checklist</h2>
                </div>
              </div>

              <div className="req-list">
                {report.eligibility.mandatory_requirements.map((req, idx) => {
                  const badge = getRequirementBadge(req.status);
                  const isOpen = expandedReqIdx === idx;
                  const hasEvidence = req.supporting_evidence?.length > 0;
                  return (
                    <div className="req-row" key={`${req.requirement}-${idx}`}>
                      <div className="req-row-main">
                        <span className={`req-badge ${badge.className}`}>
                          <badge.Icon size={13} />
                          {badge.label}
                        </span>
                        <div className="req-text">
                          <strong>{req.requirement}</strong>
                          <p>{req.assessment}</p>
                        </div>
                        {hasEvidence && (
                          <button
                            type="button"
                            className="text-button"
                            onClick={() =>
                              setExpandedReqIdx(isOpen ? null : idx)
                            }>
                            Evidence ({req.supporting_evidence.length})
                            {isOpen ? (
                              <ChevronUp size={13} />
                            ) : (
                              <ChevronDown size={13} />
                            )}
                          </button>
                        )}
                      </div>
                      {isOpen && hasEvidence && (
                        <EvidenceList evidence={req.supporting_evidence} />
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 5 CATEGORY SCORES */}
          <section className="match-categories-grid">
            {CATEGORY_META.map(({ key, label, weight }) => (
              <CategoryBreakdownCard
                key={key}
                label={label}
                weight={weight}
                category={report[key]}
              />
            ))}
          </section>

          {/* STRENGTHS / GAPS / SUGGESTIONS */}
          <section className="match-insights-grid">
            <article className="section-card insight-card">
              <div className="insight-head ok">
                <CheckCircle2 size={17} />
                <h3>Key strengths</h3>
              </div>
              {report.strengths?.length > 0 ? (
                <ul className="saved-bullets">
                  {report.strengths.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="profile-empty">No strengths listed.</p>
              )}
            </article>

            <article className="section-card insight-card">
              <div className="insight-head miss">
                <AlertCircle size={17} />
                <h3>Skill gaps</h3>
              </div>
              {report.skill_gaps?.length > 0 ? (
                <ul className="saved-bullets">
                  {report.skill_gaps.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="profile-empty">No skill gaps identified.</p>
              )}
            </article>

            <article className="section-card insight-card">
              <div className="insight-head tip">
                <Lightbulb size={17} />
                <h3>Improvement suggestions</h3>
              </div>
              {report.improvement_suggestions?.length > 0 ? (
                <ul className="saved-bullets">
                  {report.improvement_suggestions.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="profile-empty">No extra suggestions.</p>
              )}
            </article>
          </section>
        </div>
      )}
    </div>
  );
}

export default JobMatch;
