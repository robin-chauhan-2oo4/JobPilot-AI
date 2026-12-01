import {
  ArrowUpRight,
  Bookmark,
  BriefcaseBusiness,
  Clock3,
  FileUser,
  Send,
  Sparkles,
  Target,
  TrendingUp,
  WandSparkles,
  Zap,
} from "lucide-react";
import { useWorkspace } from "../hooks/useWorkspace";
import {
  computeResumeHealth,
  formatDisplayName,
  getInitials,
} from "../utils/resumeMetrics";

function formatRelativeTime(isoString) {
  if (!isoString) return "Just now";
  const diffMs = Date.now() - new Date(isoString).getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return new Date(isoString).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function getActivityIcon(type) {
  switch (type) {
    case "resume":
      return { Icon: FileUser, tone: "cyan" };
    case "match":
      return { Icon: Target, tone: "violet" };
    case "tailor":
      return { Icon: WandSparkles, tone: "cyan" };
    default:
      return { Icon: Bookmark, tone: "blue" };
  }
}

function Dashboard() {
  const {
    navigateTo,
    resumeProfile,
    savedJobs,
    discoveredData,
    lastMatch,
    tailoredByJob,
    activityLog,
  } = useWorkspace();

  const health = computeResumeHealth(resumeProfile);
  const displayName = resumeProfile?.name
    ? formatDisplayName(resumeProfile.name).split(" ")[0]
    : null;

  const tailoredCount = Object.keys(tailoredByJob || {}).length;
  const discoveredJobsList = discoveredData?.jobs || [];

  const stats = [
    {
      label: "Jobs discovered",
      value: String(discoveredData?.total_jobs ?? discoveredJobsList.length ?? 0),
      change: discoveredData
        ? `Across ${discoveredData.sources?.length || 2} job sources`
        : "Run Discover Jobs to fetch listings",
      icon: BriefcaseBusiness,
    },
    {
      label: "Saved jobs",
      value: String(savedJobs.length),
      change:
        savedJobs.length > 0
          ? "Analyzed & ready for matching"
          : "Analyze a JD to save it",
      icon: Bookmark,
    },
    {
      label: "Tailored resumes",
      value: String(tailoredCount),
      change:
        lastMatch?.result?.overall?.score != null
          ? `Last match: ${Math.round(lastMatch.result.overall.score)}%`
          : "Customize for any saved job",
      icon: Send,
    },
    {
      label: "Profile strength",
      value: `${health.overall}%`,
      change: health.statusLabel,
      icon: TrendingUp,
    },
  ];

  const previewItems =
    discoveredJobsList.length > 0
      ? discoveredJobsList.slice(0, 4).map((job, idx) => ({
          key: `disc-${job.source_id || idx}`,
          title: job.title || "Untitled role",
          company: job.company || "Company",
          location: job.is_remote ? "Remote · India" : job.location || "India",
          badge: job.role_relevance === "relevant" ? "Match" : "Related",
          initials: getInitials(job.company || job.title),
          onClick: () => navigateTo("Discover Jobs"),
        }))
      : savedJobs.slice(0, 4).map((job) => ({
          key: `saved-${job.id}`,
          title: job.job_title || job.extracted_data?.job_title || "Saved Role",
          company: job.company || job.extracted_data?.company || "Company",
          location:
            job.location ||
            job.extracted_data?.location ||
            "Location not specified",
          badge: "Saved",
          initials: getInitials(job.company || job.job_title),
          onClick: () => navigateTo("AI Job Match", { jobId: job.id }),
        }));

  return (
    <>
      <section className="welcome-section">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" />
            YOUR CAREER, IN MOTION
          </div>
          <h1>
            {displayName ? `Welcome back, ${displayName}` : "Welcome to JobPilot AI"}{" "}
            <span className="wave">✳</span>
          </h1>
          <p className="welcome-subtitle">
            {resumeProfile
              ? "Your resume profile is loaded. Discover openings, evaluate match eligibility, and tailor resumes in one flow."
              : "Upload your resume to unlock AI role suggestions, compatibility matching, and ATS-ready DOCX tailoring."}
          </p>
        </div>

        <button
          className="primary-button"
          onClick={() =>
            navigateTo(resumeProfile ? "Discover Jobs" : "My Resume")
          }>
          <Sparkles size={17} />
          {resumeProfile ? "Find my next role" : "Upload my resume"}
          <ArrowUpRight size={16} />
        </button>
      </section>

      <section className="stats-grid">
        {stats.map(({ label, value, change, icon: Icon }) => (
          <article className="stat-card" key={label}>
            <div className="stat-top">
              <span>{label}</span>
              <div className="stat-icon">
                <Icon size={18} />
              </div>
            </div>
            <div className="stat-value">{value}</div>
            <div className="stat-change">{change}</div>
          </article>
        ))}
      </section>

      <section className="content-grid">
        <div className="main-column">
          <article className="section-card resume-card">
            <div className="section-heading">
              <div>
                <div className="eyebrow">YOUR PROFILE</div>
                <h2>Resume health</h2>
              </div>
              <button
                className="text-button"
                onClick={() => navigateTo("My Resume")}>
                {resumeProfile ? "View resume" : "Upload resume"}{" "}
                <ArrowUpRight size={15} />
              </button>
            </div>

            <div className="resume-content">
              <div
                className="score-ring"
                style={{
                  background: `conic-gradient(var(--cyan) 0 ${health.overall}%, #263847 ${health.overall}% 100%)`,
                }}>
                <div className="score-ring-inner">
                  <strong>{health.overall}</strong>
                  <span>/ 100</span>
                </div>
              </div>
              <div className="resume-info">
                <div className="resume-status">
                  <span className="status-dot" />
                  {health.statusLabel}
                </div>
                <h3>{health.headline}</h3>
                <p>{health.description}</p>
                <button
                  className="secondary-button"
                  onClick={() =>
                    navigateTo(
                      resumeProfile ? "Resume Tailoring" : "My Resume",
                    )
                  }>
                  {resumeProfile ? "Tailor my resume" : "Analyze resume now"}{" "}
                  <ArrowUpRight size={15} />
                </button>
              </div>
            </div>

            <div className="progress-list">
              {health.sections.map((section) => (
                <div className="progress-row" key={section.label}>
                  <span>{section.label}</span>
                  <div className="progress-track">
                    <span style={{ width: `${section.score}%` }} />
                  </div>
                  <strong>{section.score}%</strong>
                </div>
              ))}
            </div>
          </article>

          <article className="section-card jobs-card">
            <div className="section-heading">
              <div>
                <div className="eyebrow">
                  {discoveredJobsList.length > 0
                    ? "DISCOVERED OPPORTUNITIES"
                    : "SAVED SHORTLIST"}
                </div>
                <h2>
                  {discoveredJobsList.length > 0
                    ? "Recent discovered jobs"
                    : "Saved jobs ready for matching"}
                </h2>
              </div>
              <button
                className="text-button"
                onClick={() =>
                  navigateTo(
                    discoveredJobsList.length > 0
                      ? "Discover Jobs"
                      : "Saved Jobs",
                  )
                }>
                View all <ArrowUpRight size={15} />
              </button>
            </div>

            {previewItems.length > 0 ? (
              <div className="jobs-list">
                {previewItems.map((job) => (
                  <div className="job-row" key={job.key}>
                    <div className="company-logo">{job.initials}</div>
                    <div className="job-details">
                      <h3>{job.title}</h3>
                      <p>{job.company}</p>
                      <span className="job-location">{job.location}</span>
                    </div>
                    <div className="job-match">
                      <strong>{job.badge}</strong>
                      <span>status</span>
                    </div>
                    <button
                      className="icon-button job-open"
                      onClick={job.onClick}
                      aria-label={`Open ${job.title}`}>
                      <ArrowUpRight size={18} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="dashboard-empty-box">
                <p>
                  No discovered or saved jobs in your workspace yet. Discover live
                  openings or paste a job description to analyze and save it.
                </p>
                <div className="dashboard-empty-actions">
                  <button
                    className="secondary-button"
                    onClick={() => navigateTo("Discover Jobs")}>
                    Discover Jobs <ArrowUpRight size={14} />
                  </button>
                  <button
                    className="secondary-button"
                    onClick={() => navigateTo("Saved Jobs")}>
                    Analyze a JD <ArrowUpRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </article>
        </div>

        <div className="right-column">
          <article className="ai-card">
            <div className="ai-card-top">
              <div className="ai-spark">
                <Sparkles size={19} />
              </div>
              <span>JOBPILOT INTELLIGENCE</span>
            </div>
            <h2>Your career copilot is ready.</h2>
            <p>
              Run evidence-backed resume-to-job matching, verify mandatory
              eligibility, and tailor an ATS-ready DOCX resume.
            </p>
            <button onClick={() => navigateTo("AI Job Match")}>
              Open AI Job Match <ArrowUpRight size={16} />
            </button>
            <div className="ai-decoration">✳</div>
          </article>

          <article className="section-card activity-card">
            <div className="section-heading">
              <div>
                <div className="eyebrow">YOUR PROGRESS</div>
                <h2>Recent activity</h2>
              </div>
              <Clock3 size={18} className="muted-icon" />
            </div>
            <div className="activity-list">
              {activityLog.length > 0 ? (
                activityLog.slice(0, 4).map((item) => {
                  const { Icon, tone } = getActivityIcon(item.type);
                  return (
                    <div className="activity-item" key={item.id}>
                      <div className={`activity-icon ${tone}`}>
                        <Icon size={16} />
                      </div>
                      <div>
                        <strong>{item.title}</strong>
                        <span>{item.subtitle}</span>
                        <small>{formatRelativeTime(item.timestamp)}</small>
                      </div>
                    </div>
                  );
                })
              ) : (
                <>
                  <div className="activity-item">
                    <div className="activity-icon cyan">
                      <FileUser size={16} />
                    </div>
                    <div>
                      <strong>1. Analyze your resume</strong>
                      <span>Extract structured skills & experience</span>
                      <small>Start in My Resume</small>
                    </div>
                  </div>
                  <div className="activity-item">
                    <div className="activity-icon violet">
                      <Target size={16} />
                    </div>
                    <div>
                      <strong>2. Match against a job</strong>
                      <span>Check eligibility and evidence-backed score</span>
                      <small>Open AI Job Match</small>
                    </div>
                  </div>
                  <div className="activity-item">
                    <div className="activity-icon blue">
                      <WandSparkles size={16} />
                    </div>
                    <div>
                      <strong>3. Tailor & export DOCX</strong>
                      <span>Download a role-specific ATS resume</span>
                      <small>Open Resume Tailoring</small>
                    </div>
                  </div>
                </>
              )}
            </div>
          </article>

          <article className="tip-card">
            <div className="tip-icon">
              <Zap size={17} />
            </div>
            <div>
              <strong>Pro tip</strong>
              <p>
                Save any job description first so JobPilot AI structures its
                mandatory requirements and lets you tailor a custom DOCX resume
                for that exact role.
              </p>
            </div>
          </article>
        </div>
      </section>

      <footer className="dashboard-footer">
        <span>Made for your next big move.</span>
        <span>
          JOBPILOT AI <span className="footer-dot">✳</span>
        </span>
      </footer>
    </>
  );
}

export default Dashboard;
