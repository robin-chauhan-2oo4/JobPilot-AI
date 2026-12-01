import { useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  Building2,
  MapPin,
  BriefcaseBusiness,
  GraduationCap,
  ExternalLink,
  Plus,
  Search,
  Sparkles,
  Target,
  WandSparkles,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  FileText,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { analyzeAndSaveJob } from "../services/jobService";
import { useWorkspace } from "../hooks/useWorkspace";

function formatSavedDate(value) {
  if (!value) return "Saved recently";
  const parsed = new Date(value.replace(" ", "T"));
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function SavedJobs() {
  const {
    savedJobs,
    savedJobsLoading,
    savedJobsError,
    refreshSavedJobs,
    selectedJobId,
    setSelectedJobId,
    navigateTo,
    logActivity,
  } = useWorkspace();

  const [search, setSearch] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [jdText, setJdText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");
  const [showRawJd, setShowRawJd] = useState(false);

  const filteredJobs = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return savedJobs;
    return savedJobs.filter((job) => {
      const data = job.extracted_data || {};
      return [
        job.job_title,
        job.company,
        job.location,
        data.job_summary,
        ...(data.required_skills || []),
      ].some((val) => String(val || "").toLowerCase().includes(query));
    });
  }, [savedJobs, search]);

  useEffect(() => {
    if (
      savedJobs.length > 0 &&
      !savedJobs.some((job) => job.id === selectedJobId)
    ) {
      setSelectedJobId(savedJobs[0].id);
    }
  }, [savedJobs, selectedJobId, setSelectedJobId]);

  const activeJob = useMemo(
    () =>
      savedJobs.find((job) => job.id === selectedJobId) ||
      filteredJobs[0] ||
      null,
    [savedJobs, filteredJobs, selectedJobId],
  );

  const handleAnalyzeAndSave = async (event) => {
    event.preventDefault();
    const trimmed = jdText.trim();
    if (trimmed.length < 50) {
      setFormError(
        `Job description must be at least 50 characters (currently ${trimmed.length}).`,
      );
      return;
    }

    setSubmitting(true);
    setFormError("");
    setFormSuccess("");

    try {
      const result = await analyzeAndSaveJob(trimmed, sourceUrl.trim() || null);
      await refreshSavedJobs();
      setSelectedJobId(result.job_id);
      setJdText("");
      setSourceUrl("");
      setShowAddForm(false);
      setFormSuccess(
        `Analyzed and saved "${result.job?.job_title || "Job"}" (#${result.job_id}).`,
      );
      logActivity(
        "saved",
        "Job analyzed & saved",
        `${result.job?.job_title || "Untitled role"} at ${result.job?.company || "Company"}`,
      );
    } catch (err) {
      setFormError(
        err.response?.data?.detail ||
          "Could not analyze and save job description.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const extracted = activeJob?.extracted_data || {};

  return (
    <div className="saved-page">
      <div className="discover-heading">
        <div>
          <div className="eyebrow">YOUR SHORTLIST & STRUCTURED JDS</div>
          <h1>Saved Jobs</h1>
          <p>
            Analyze job descriptions into structured requirements and launch AI
            matching or resume tailoring.
          </p>
        </div>

        <div className="saved-header-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={refreshSavedJobs}
            disabled={savedJobsLoading}>
            <RefreshCw size={15} className={savedJobsLoading ? "spin" : ""} />
            Refresh
          </button>
          <button
            type="button"
            className="primary-button"
            onClick={() => {
              setShowAddForm((prev) => !prev);
              setFormError("");
            }}>
            <Plus size={16} />
            {showAddForm ? "Close JD form" : "Analyze & Save JD"}
          </button>
        </div>
      </div>

      {formSuccess && (
        <div className="job-eligible" style={{ marginBottom: 16 }}>
          <CheckCircle2 size={16} />
          <span>{formSuccess}</span>
        </div>
      )}

      {showAddForm && (
        <section className="section-card jd-analyze-card">
          <div className="section-heading" style={{ marginBottom: 16 }}>
            <div>
              <div className="eyebrow">AI JOB DESCRIPTION PARSER</div>
              <h2>Analyze & save a job description</h2>
            </div>
          </div>

          <form onSubmit={handleAnalyzeAndSave} className="jd-form">
            <label className="editor-field">
              <span>Job description text (minimum 50 characters)</span>
              <textarea
                rows={7}
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                placeholder="Paste the full job description here including role title, responsibilities, required skills, and experience..."
              />
              <small className="filter-hint">
                {jdText.trim().length} / 50 minimum characters
              </small>
            </label>

            <label className="editor-field">
              <span>Job posting URL (optional)</span>
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://company.com/careers/role"
              />
            </label>

            {formError && (
              <div className="resume-error">
                <AlertCircle size={16} />
                {formError}
              </div>
            )}

            <div className="editor-actions">
              <button
                type="submit"
                className="primary-button"
                disabled={submitting}>
                {submitting ? (
                  <>
                    <LoaderCircle className="spin" size={16} />
                    Analyzing with AI...
                  </>
                ) : (
                  <>
                    <Sparkles size={16} />
                    Analyze & save job
                  </>
                )}
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setShowAddForm(false)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {savedJobsError && (
        <div className="discover-error">
          <AlertCircle size={17} /> {savedJobsError}
        </div>
      )}

      {savedJobsLoading && savedJobs.length === 0 ? (
        <div className="discover-loading section-card">
          <div className="loading-orb">
            <LoaderCircle className="spin" size={24} />
          </div>
          <h3>Loading saved jobs</h3>
          <p>Fetching your analyzed job descriptions from the database.</p>
        </div>
      ) : savedJobs.length === 0 ? (
        <div className="discover-empty section-card">
          <div className="empty-icon">
            <Bookmark size={24} />
          </div>
          <h3>No saved jobs yet</h3>
          <p>
            Paste a job description using "Analyze & Save JD" above, or save an
            opening directly from Discover Jobs.
          </p>
          <div className="dashboard-empty-actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => setShowAddForm(true)}>
              <Plus size={15} /> Analyze & Save JD
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => navigateTo("Discover Jobs")}>
              Discover Jobs
            </button>
          </div>
        </div>
      ) : (
        <div className="saved-layout">
          <aside className="section-card saved-list-panel">
            <div className="discover-search-input" style={{ width: "100%" }}>
              <Search size={16} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter saved jobs..."
              />
            </div>

            <div className="saved-count-label">
              {filteredJobs.length} of {savedJobs.length} saved jobs
            </div>

            <div className="saved-job-list">
              {filteredJobs.map((job) => {
                const isSelected = activeJob?.id === job.id;
                const reqSkills = job.extracted_data?.required_skills || [];
                return (
                  <button
                    type="button"
                    key={job.id}
                    className={`saved-job-item ${isSelected ? "active" : ""}`}
                    onClick={() => {
                      setSelectedJobId(job.id);
                      setShowRawJd(false);
                    }}>
                    <div className="saved-job-item-top">
                      <strong>
                        {job.job_title ||
                          job.extracted_data?.job_title ||
                          `Saved Job #${job.id}`}
                      </strong>
                      <span className="saved-id-tag">#{job.id}</span>
                    </div>
                    <div className="saved-job-company">
                      {job.company ||
                        job.extracted_data?.company ||
                        "Company not listed"}
                    </div>
                    <div className="saved-job-meta">
                      <span>
                        <MapPin size={12} />{" "}
                        {job.location ||
                          job.extracted_data?.location ||
                          "Location N/A"}
                      </span>
                      <span>{reqSkills.length} req skills</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {activeJob && (
            <section className="section-card saved-detail-panel">
              <div className="saved-detail-header">
                <div>
                  <div className="eyebrow">
                    SAVED JOB #{activeJob.id} ·{" "}
                    {formatSavedDate(activeJob.created_at)}
                  </div>
                  <h2>
                    {activeJob.job_title ||
                      extracted.job_title ||
                      "Untitled Role"}
                  </h2>
                  <p className="saved-detail-company">
                    <Building2 size={15} />{" "}
                    {activeJob.company ||
                      extracted.company ||
                      "Company not specified"}
                  </p>
                </div>

                <div className="saved-detail-cta">
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() =>
                      navigateTo("AI Job Match", { jobId: activeJob.id })
                    }>
                    <Target size={15} /> Run AI Match
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() =>
                      navigateTo("Resume Tailoring", { jobId: activeJob.id })
                    }>
                    <WandSparkles size={15} /> Tailor Resume
                  </button>
                </div>
              </div>

              <div className="job-meta">
                <span>
                  <MapPin size={14} />{" "}
                  {activeJob.location || extracted.location || "Not specified"}
                </span>
                <span>
                  <BriefcaseBusiness size={14} />{" "}
                  {extracted.employment_type || "Type N/A"}
                </span>
                <span>
                  Experience:{" "}
                  <strong>
                    {extracted.experience_required || "Not specified"}
                  </strong>
                </span>
                <span>
                  <GraduationCap size={14} />{" "}
                  {extracted.education_required || "Education N/A"}
                </span>
                {activeJob.source_url && (
                  <a
                    href={activeJob.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-button">
                    Original posting <ExternalLink size={13} />
                  </a>
                )}
              </div>

              {extracted.job_summary && (
                <div className="saved-section-block">
                  <h3>Role summary</h3>
                  <p>{extracted.job_summary}</p>
                </div>
              )}

              <div className="saved-skills-grid">
                <div className="saved-section-block">
                  <h3>Required skills</h3>
                  {extracted.required_skills?.length > 0 ? (
                    <div className="profile-chips">
                      {extracted.required_skills.map((skill, idx) => (
                        <span className="profile-chip" key={idx}>
                          {skill}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="profile-empty">None extracted</span>
                  )}
                </div>

                <div className="saved-section-block">
                  <h3>Preferred skills</h3>
                  {extracted.preferred_skills?.length > 0 ? (
                    <div className="profile-chips">
                      {extracted.preferred_skills.map((skill, idx) => (
                        <span className="profile-chip" key={idx}>
                          {skill}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="profile-empty">None extracted</span>
                  )}
                </div>
              </div>

              {extracted.responsibilities?.length > 0 && (
                <div className="saved-section-block">
                  <h3>Key responsibilities</h3>
                  <ul className="saved-bullets">
                    {extracted.responsibilities.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {extracted.qualifications?.length > 0 && (
                <div className="saved-section-block">
                  <h3>Qualifications</h3>
                  <ul className="saved-bullets">
                    {extracted.qualifications.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="raw-jd-toggle">
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setShowRawJd((prev) => !prev)}>
                  <FileText size={14} />
                  {showRawJd
                    ? "Hide original job description"
                    : "View original job description"}
                  {showRawJd ? (
                    <ChevronUp size={14} />
                  ) : (
                    <ChevronDown size={14} />
                  )}
                </button>
                {showRawJd && (
                  <pre className="raw-jd-box">{activeJob.job_description}</pre>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export default SavedJobs;
