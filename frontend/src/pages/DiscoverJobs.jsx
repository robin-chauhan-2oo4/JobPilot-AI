import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  MapPin,
  BriefcaseBusiness,
  Clock3,
  ExternalLink,
  RefreshCw,
  Sparkles,
  SlidersHorizontal,
  Building2,
  Globe2,
  AlertTriangle,
  CheckCircle2,
  X,
  Bookmark,
  BookmarkCheck,
  Target,
  LoaderCircle,
  Eye,
  Compass,
} from "lucide-react";

import {
  analyzeAndSaveJob,
  discoverJobs,
  getJobSearchLinks,
  suggestJobRoles,
} from "../services/jobService";
import { useWorkspace } from "../hooks/useWorkspace";
import { buildJobDescriptionText } from "../utils/resumeMetrics";

const DEFAULT_ROLES = [
  "MERN Stack Developer",
  "Full Stack Developer",
  "React Developer",
  "Node.js Developer",
];

const DEFAULT_LOCATIONS = ["Faridabad", "Gurugram", "Delhi", "Noida"];

const WORK_MODES = ["All", "On-site", "Hybrid", "Remote"];

function formatSalary(salary) {
  if (!salary) return "Not disclosed";

  if (typeof salary === "string" || typeof salary === "number") {
    return String(salary);
  }

  const { minimum, maximum, currency, period } = salary;

  const periodLabels = {
    annual: "/ year",
    monthly: "/ month",
    weekly: "/ week",
    daily: "/ day",
    hourly: "/ hour",
  };

  const periodLabel = periodLabels[period?.toLowerCase()] || "";

  if (minimum == null && maximum == null) {
    return "Not disclosed";
  }

  const formatAmount = (amount) => {
    if (amount == null) return null;

    const formatted = new Intl.NumberFormat("en-IN", {
      maximumFractionDigits: 0,
    }).format(amount);

    return currency ? `${currency} ${formatted}` : formatted;
  };

  let result;

  if (minimum != null && maximum != null) {
    result = `${formatAmount(minimum)} – ${formatAmount(maximum)}`;
  } else if (minimum != null) {
    result = `From ${formatAmount(minimum)}`;
  } else {
    result = `Up to ${formatAmount(maximum)}`;
  }

  return `${result}${periodLabel ? ` ${periodLabel}` : ""}`;
}

function formatExperience(job) {
  const min = job.experience_min_years;
  const max = job.experience_max_years;

  if (min !== null && min !== undefined && max !== null && max !== undefined) {
    return `${min}–${max} years`;
  }

  if (min !== null && min !== undefined) {
    return `${min}+ years`;
  }

  if (
    job.fresher_friendly ||
    /fresher|entry|junior|trainee/i.test(job.seniority || "")
  ) {
    return "Fresher / Entry level";
  }

  return "Not specified";
}

function formatWorkMode(job) {
  const mode = String(job.work_mode || "").toLowerCase();

  if (job.is_remote || mode.includes("remote")) return "Remote";
  if (mode.includes("hybrid")) return "Hybrid";
  if (
    mode.includes("onsite") ||
    mode.includes("on-site") ||
    mode.includes("office")
  ) {
    return "On-site";
  }

  return job.work_mode || "Not specified";
}

function formatDate(value) {
  if (!value) return "Date not provided";

  let date;

  if (typeof value === "number" || /^\d+$/.test(String(value))) {
    const timestamp = Number(value);
    date = new Date(timestamp < 1e12 ? timestamp * 1000 : timestamp);
  } else {
    date = new Date(value);
  }

  if (Number.isNaN(date.getTime())) return "Date not provided";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function stripHtml(text) {
  const withoutTags = String(text || "").replace(/<[^>]*>/g, " ");
  if (typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(withoutTags, "text/html");
    return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
  }
  return withoutTags.replace(/\s+/g, " ").trim();
}

function JobDetailsModal({ job, savedMatch, onClose, onSave, onMatch, saving }) {
  if (!job) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-card-wide"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="eyebrow">{job.source || "JOB DETAILS"}</div>
            <h2>{job.title || "Untitled role"}</h2>
            <p className="modal-subtitle">
              {job.company || "Company not provided"} ·{" "}
              {job.location || "Location not specified"}
            </p>
          </div>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close job details">
            <X size={18} />
          </button>
        </div>

        <div className="job-meta">
          <span>
            <BriefcaseBusiness size={14} /> {formatExperience(job)}
          </span>
          <span>
            <Globe2 size={14} /> {formatWorkMode(job)}
          </span>
          <span>
            <Clock3 size={14} /> {job.employment_type || "Full-time"}
          </span>
          <span>
            Salary: <strong>{formatSalary(job.salary)}</strong>
          </span>
        </div>

        {job.eligibility_warning && (
          <div className="job-warning" style={{ marginBottom: 14 }}>
            <AlertTriangle size={16} />
            <span>{job.eligibility_warning}</span>
          </div>
        )}

        <div className="modal-description-scroll">
          {job.summary && (
            <>
              <h4>Summary</h4>
              <p>{stripHtml(job.summary)}</p>
            </>
          )}
          {job.description && (
            <>
              <h4>Full description</h4>
              <p>{stripHtml(job.description)}</p>
            </>
          )}
        </div>

        <div className="modal-footer-actions">
          <button
            type="button"
            className="secondary-button"
            disabled={saving || Boolean(savedMatch)}
            onClick={() => onSave(job)}>
            {saving ? (
              <LoaderCircle className="spin" size={14} />
            ) : savedMatch ? (
              <BookmarkCheck size={14} />
            ) : (
              <Bookmark size={14} />
            )}
            {savedMatch ? "Saved to workspace" : "Save & analyze JD"}
          </button>

          <button
            type="button"
            className="primary-button"
            disabled={saving}
            onClick={() => onMatch(job)}>
            <Target size={15} />
            Run AI Job Match
          </button>

          {job.application_url && (
            <a
              className="job-apply-button"
              href={job.application_url}
              target="_blank"
              rel="noopener noreferrer">
              Apply externally <ExternalLink size={14} />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function JobCard({
  job,
  savedMatch,
  busyAction,
  onViewDetails,
  onSaveJob,
  onMatchJob,
}) {
  const workMode = formatWorkMode(job);

  return (
    <article className="job-card">
      <div className="job-card-top">
        <div className="job-company-icon">
          <Building2 size={22} />
        </div>

        <div className="job-card-heading">
          <div className="job-source">{job.source || "Job listing"}</div>
          <h3>{job.title || "Untitled role"}</h3>
          <p>{job.company || "Company not provided"}</p>
        </div>

        <span
          className={`job-relevance ${
            job.role_relevance === "relevant" ? "is-relevant" : "is-related"
          }`}>
          {job.role_relevance === "relevant" ? "Role match" : "Related role"}
        </span>
      </div>

      <div className="job-meta">
        <span>
          <MapPin size={14} />{" "}
          {job.is_remote
            ? job.location?.toLowerCase().includes("india")
              ? "Remote · India eligible"
              : "Remote"
            : job.location || "Location not specified"}
        </span>
        <span>
          <BriefcaseBusiness size={14} /> {formatExperience(job)}
        </span>
        <span>
          <Globe2 size={14} /> {workMode}
        </span>
        <span>
          <Clock3 size={14} />{" "}
          {job.employment_type || "Employment type not specified"}
        </span>
      </div>

      <div className="job-salary">
        <span>Salary</span>
        <strong>{formatSalary(job.salary)}</strong>
      </div>

      {job.summary && <p className="job-description">{stripHtml(job.summary)}</p>}

      {job.eligibility_warning && (
        <div className="job-warning">
          <AlertTriangle size={16} />
          <span>{job.eligibility_warning}</span>
        </div>
      )}

      {!job.eligibility_warning && (
        <div className="job-eligible">
          <CheckCircle2 size={15} />
          No additional experience warning detected
        </div>
      )}

      <div className="job-card-footer job-card-footer-wrap">
        <span className="job-posted">
          Posted: {formatDate(job.posted_date)}
        </span>

        <div className="job-card-actions">
          <button
            type="button"
            className="job-action-btn"
            onClick={() => onViewDetails(job)}
            title="View full description">
            <Eye size={14} /> Details
          </button>

          <button
            type="button"
            className={`job-action-btn ${savedMatch ? "saved" : ""}`}
            disabled={busyAction || Boolean(savedMatch)}
            onClick={() => onSaveJob(job)}
            title={
              savedMatch
                ? "Already saved in database"
                : "Analyze & save to Saved Jobs"
            }>
            {busyAction ? (
              <LoaderCircle className="spin" size={14} />
            ) : savedMatch ? (
              <BookmarkCheck size={14} />
            ) : (
              <Bookmark size={14} />
            )}
            {savedMatch ? "Saved" : "Save"}
          </button>

          <button
            type="button"
            className="job-action-btn primary"
            disabled={busyAction}
            onClick={() => onMatchJob(job)}
            title="Analyze match against your resume">
            <Target size={14} /> Match
          </button>

          <a
            className="job-apply-button"
            href={job.application_url}
            target="_blank"
            rel="noopener noreferrer">
            Apply <ExternalLink size={14} />
          </a>
        </div>
      </div>
    </article>
  );
}

function DiscoverJobs() {
  const {
    resumeProfile,
    discoveredData,
    setDiscoveredData,
    suggestedRoles,
    setSuggestedRoles,
    savedJobs,
    refreshSavedJobs,
    navigateTo,
    logActivity,
  } = useWorkspace();

  const [roles, setRoles] = useState(DEFAULT_ROLES);
  const [locations, setLocations] = useState(DEFAULT_LOCATIONS);
  const [roleInput, setRoleInput] = useState("");
  const [locationInput, setLocationInput] = useState("");
  const [search, setSearch] = useState("");
  const [workMode, setWorkMode] = useState("All");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [suggestingRoles, setSuggestingRoles] = useState(false);
  const [suggestError, setSuggestError] = useState("");

  const [portalLinks, setPortalLinks] = useState([]);
  const [loadingLinks, setLoadingLinks] = useState(false);

  const [busyJobKey, setBusyJobKey] = useState(null);
  const [actionNotice, setActionNotice] = useState("");
  const [activeModalJob, setActiveModalJob] = useState(null);

  const jobs = useMemo(
    () => (Array.isArray(discoveredData?.jobs) ? discoveredData.jobs : []),
    [discoveredData],
  );

  const runDiscovery = useCallback(async () => {
    if (!roles.length || !locations.length) {
      setError("Select at least one job role and one location.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const result = await discoverJobs(roles, locations);
      setDiscoveredData(result);
      logActivity(
        "discover",
        "Job discovery completed",
        `${result.total_jobs ?? 0} openings found`,
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to discover jobs. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [roles, locations, setDiscoveredData, logActivity]);

  const initialFetchStarted = useRef(false);

  useEffect(() => {
    if (discoveredData || initialFetchStarted.current) return;
    initialFetchStarted.current = true;

    let cancelled = false;

    Promise.resolve().then(() => {
      if (!cancelled) {
        runDiscovery();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [discoveredData, runDiscovery]);

  const handleSuggestRoles = async () => {
    if (!resumeProfile) {
      navigateTo("My Resume");
      return;
    }

    setSuggestingRoles(true);
    setSuggestError("");
    try {
      const data = await suggestJobRoles(resumeProfile);
      const list = Array.isArray(data.suggested_roles)
        ? data.suggested_roles
        : [];
      setSuggestedRoles(list);
      logActivity(
        "discover",
        "AI suggested target roles",
        `${list.length} roles generated from resume`,
      );
    } catch (err) {
      setSuggestError(
        err.response?.data?.detail || "Could not suggest job roles right now.",
      );
    } finally {
      setSuggestingRoles(false);
    }
  };

  const handleGenerateLinks = async () => {
    if (!roles.length || !locations.length) {
      setError("Select at least one job role and one location.");
      return;
    }

    setLoadingLinks(true);
    try {
      const data = await getJobSearchLinks(roles, locations);
      setPortalLinks(Array.isArray(data.searches) ? data.searches : []);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Could not generate job portal links.",
      );
    } finally {
      setLoadingLinks(false);
    }
  };

  const getSavedJobMatch = useCallback(
    (job) => {
      const url = (job.application_url || job.source_url || "").trim();
      if (!url) return null;
      return savedJobs.find((saved) => (saved.source_url || "").trim() === url);
    },
    [savedJobs],
  );

  const ensureJobSaved = async (job) => {
    const existing = getSavedJobMatch(job);
    if (existing) return existing.id;

    const jdText = buildJobDescriptionText(job);
    const safeJdText =
      jdText.length >= 50
        ? jdText
        : `${jdText}\n\nFull-time software engineering opportunity at ${job.company || "the company"} for ${job.title || "this role"}.`;

    const res = await analyzeAndSaveJob(
      safeJdText,
      job.application_url || job.source_url || null,
    );
    await refreshSavedJobs();
    logActivity(
      "saved",
      "Job analyzed & saved",
      `${res.job?.job_title || job.title} at ${res.job?.company || job.company}`,
    );
    return res.job_id;
  };

  const handleSaveJob = async (job) => {
    const key = job.application_url || job.source_id || job.title;
    setBusyJobKey(key);
    setActionNotice("");
    setError("");
    try {
      await ensureJobSaved(job);
      setActionNotice(`Saved "${job.title}" to Saved Jobs.`);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Could not analyze and save this job.",
      );
    } finally {
      setBusyJobKey(null);
    }
  };

  const handleMatchJob = async (job) => {
    const key = job.application_url || job.source_id || job.title;
    setBusyJobKey(key);
    setError("");
    try {
      const jobId = await ensureJobSaved(job);
      setActiveModalJob(null);
      navigateTo("AI Job Match", { jobId });
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Could not prepare job for AI matching.",
      );
    } finally {
      setBusyJobKey(null);
    }
  };

  const toggleItem = (item, list, setter) => {
    setter(
      list.includes(item)
        ? list.filter((value) => value !== item)
        : [...list, item],
    );
  };

  const addRole = (valueToAdd = roleInput) => {
    const value = valueToAdd.trim();

    if (
      !value ||
      roles.some((role) => role.toLowerCase() === value.toLowerCase())
    ) {
      return;
    }

    setRoles((current) => [...current, value]);
    if (valueToAdd === roleInput) setRoleInput("");
  };

  const addLocation = () => {
    const value = locationInput.trim();
    if (
      !value ||
      locations.some((loc) => loc.toLowerCase() === value.toLowerCase())
    ) {
      return;
    }
    setLocations((current) => [...current, value]);
    setLocationInput("");
  };

  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      const query = search.trim().toLowerCase();

      const matchesSearch =
        !query ||
        [
          job.title,
          job.company,
          job.location,
          job.summary,
          job.description,
          job.source,
        ].some((value) =>
          String(value || "")
            .toLowerCase()
            .includes(query),
        );

      const mode = formatWorkMode(job);
      const matchesMode = workMode === "All" || mode === workMode;

      return matchesSearch && matchesMode;
    });
  }, [jobs, search, workMode]);

  const sourceCounts = discoveredData?.source_counts || {};
  const rejectedCounts = discoveredData?.rejected_counts || {};

  return (
    <div className="discover-page">
      <div className="discover-heading">
        <div>
          <div className="eyebrow">YOUR NEXT OPPORTUNITY STARTS HERE</div>
          <h1>Discover Jobs</h1>
          <p>
            Explore relevant full-time opportunities that match your skills and
            experience.
          </p>
        </div>

        <button
          className="primary-button discover-refresh"
          onClick={runDiscovery}
          disabled={loading}>
          <RefreshCw size={16} className={loading ? "spin" : ""} />
          {loading ? "Searching..." : "Refresh jobs"}
        </button>
      </div>

      {/* AI ROLE SUGGESTIONS CARD */}
      <section className="section-card ai-roles-card">
        <div className="discover-filter-heading" style={{ marginBottom: 14 }}>
          <div className="discover-filter-title">
            <Sparkles size={18} />
            <h2>AI Role Suggestions</h2>
          </div>
          <button
            type="button"
            className="secondary-button"
            onClick={handleSuggestRoles}
            disabled={suggestingRoles}>
            {suggestingRoles ? (
              <>
                <LoaderCircle className="spin" size={14} /> Suggesting...
              </>
            ) : resumeProfile ? (
              <>
                <Sparkles size={14} /> Suggest roles from my resume
              </>
            ) : (
              <>Upload resume to unlock suggestions</>
            )}
          </button>
        </div>

        {suggestError && (
          <div className="discover-error">
            <AlertTriangle size={16} /> {suggestError}
          </div>
        )}

        {suggestedRoles.length > 0 ? (
          <div className="suggested-roles-grid">
            {suggestedRoles.map((item) => {
              const isSelected = roles.some(
                (r) => r.toLowerCase() === item.role_title.toLowerCase(),
              );
              return (
                <div className="suggested-role-item" key={item.role_title}>
                  <div className="suggested-role-top">
                    <strong>{item.role_title}</strong>
                    <button
                      type="button"
                      className={`filter-chip ${isSelected ? "active" : ""}`}
                      onClick={() =>
                        isSelected
                          ? setRoles((curr) =>
                              curr.filter(
                                (r) =>
                                  r.toLowerCase() !==
                                  item.role_title.toLowerCase(),
                              ),
                            )
                          : addRole(item.role_title)
                      }>
                      {isSelected ? "Added ✓" : "+ Add role"}
                    </button>
                  </div>
                  <p>{item.reason}</p>
                  {item.matching_skills?.length > 0 && (
                    <div className="profile-chips">
                      {item.matching_skills.slice(0, 5).map((skill) => (
                        <span className="profile-chip" key={skill}>
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="filter-hint" style={{ marginTop: 0 }}>
            {resumeProfile
              ? "Click 'Suggest roles from my resume' to let AI recommend best-fit job titles."
              : "Upload and analyze your resume in My Resume to generate personalized role recommendations."}
          </p>
        )}
      </section>

      <section className="section-card discover-filter-card">
        <div className="discover-filter-heading">
          <div className="discover-filter-title">
            <SlidersHorizontal size={18} />
            <h2>Search preferences</h2>
          </div>
          <span>Full-time · Fresher / 0–1 year target</span>
        </div>

        <div className="discover-filter-group">
          <label>Job roles</label>

          <div className="filter-chips">
            {roles.map((role) => (
              <button
                type="button"
                className="filter-chip active"
                key={role}
                onClick={() => toggleItem(role, roles, setRoles)}>
                {role} <X size={13} />
              </button>
            ))}
          </div>

          <div className="role-add-row">
            <input
              value={roleInput}
              onChange={(event) => setRoleInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addRole();
                }
              }}
              placeholder="Add another role..."
            />
            <button
              className="secondary-button"
              onClick={() => addRole()}
              type="button">
              Add role
            </button>
          </div>
        </div>

        <div className="discover-filter-group">
          <label>Preferred locations</label>

          <div className="filter-chips">
            {locations.map((location) => (
              <button
                type="button"
                className="filter-chip active"
                key={location}
                onClick={() => toggleItem(location, locations, setLocations)}>
                <MapPin size={13} />
                {location}
                <X size={13} />
              </button>
            ))}
          </div>

          <div className="filter-chips location-presets">
            {["Faridabad", "Gurugram", "Delhi", "Noida", "Bengaluru", "Remote"].map(
              (location) => (
                <button
                  type="button"
                  className={`filter-chip ${
                    locations.includes(location) ? "selected" : ""
                  }`}
                  key={location}
                  onClick={() => toggleItem(location, locations, setLocations)}>
                  {locations.includes(location) ? "Selected" : "+ Add"}{" "}
                  {location}
                </button>
              ),
            )}
          </div>

          <div className="role-add-row">
            <input
              value={locationInput}
              onChange={(event) => setLocationInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addLocation();
                }
              }}
              placeholder="Add custom city..."
            />
            <button
              className="secondary-button"
              onClick={addLocation}
              type="button">
              Add city
            </button>
          </div>
        </div>

        <div className="discover-filter-group">
          <label>Work arrangement</label>
          <div className="work-mode-options">
            {WORK_MODES.map((mode) => (
              <button
                type="button"
                key={mode}
                className={`work-mode-button ${workMode === mode ? "active" : ""}`}
                onClick={() => setWorkMode(mode)}>
                {mode}
              </button>
            ))}
          </div>
          <small className="filter-hint">
            Work arrangement filters the returned results in your browser.
          </small>
        </div>

        <div className="discover-action-row">
          <button
            className="primary-button discover-search-button"
            onClick={runDiscovery}
            disabled={loading || !roles.length || !locations.length}>
            <Sparkles size={17} />
            Discover matching jobs
          </button>

          <button
            type="button"
            className="secondary-button portal-links-btn"
            onClick={handleGenerateLinks}
            disabled={loadingLinks || !roles.length || !locations.length}>
            {loadingLinks ? (
              <LoaderCircle className="spin" size={15} />
            ) : (
              <Compass size={15} />
            )}
            Generate portal links
          </button>
        </div>
      </section>

      {portalLinks.length > 0 && (
        <section className="section-card portal-links-card">
          <div className="discover-filter-heading" style={{ marginBottom: 14 }}>
            <div className="discover-filter-title">
              <Compass size={18} />
              <h2>Direct Portal Searches (Naukri · LinkedIn · Cutshort)</h2>
            </div>
            <button
              type="button"
              className="text-button"
              onClick={() => setPortalLinks([])}>
              Hide links
            </button>
          </div>
          <div className="portal-links-grid">
            {portalLinks.map((entry, idx) => (
              <div className="portal-link-row" key={`${entry.role}-${entry.location}-${idx}`}>
                <div className="portal-link-meta">
                  <strong>{entry.role}</strong>
                  <span>{entry.location}</span>
                </div>
                <div className="portal-link-buttons">
                  {(entry.platforms || []).map((platform) => (
                    <a
                      key={platform.name}
                      href={platform.search_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="job-action-btn">
                      {platform.name} <ExternalLink size={12} />
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {actionNotice && (
        <div className="job-eligible" style={{ marginBottom: 15 }}>
          <CheckCircle2 size={16} />
          <span>{actionNotice}</span>
        </div>
      )}

      {error && (
        <div className="discover-error">
          <AlertTriangle size={17} />
          {error}
        </div>
      )}

      <div className="discover-results-heading">
        <div>
          <div className="eyebrow">CURATED OPPORTUNITIES</div>
          <h2>Job matches</h2>
          <p>
            {loading
              ? "Searching available job sources..."
              : `${filteredJobs.length} matching jobs shown`}
          </p>
        </div>

        <div className="discover-search-input">
          <Search size={17} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search title, company or location"
          />
        </div>
      </div>

      {discoveredData && (
        <div className="discovery-stats">
          <div className="discovery-stat">
            <span>Jobs found</span>
            <strong>{discoveredData.total_jobs ?? jobs.length}</strong>
          </div>

          <div className="discovery-stat">
            <span>JobsForce fetched</span>
            <strong>{sourceCounts["JobsForce India"]?.fetched ?? 0}</strong>
          </div>

          <div className="discovery-stat">
            <span>Himalayas fetched</span>
            <strong>{sourceCounts.Himalayas?.fetched ?? 0}</strong>
          </div>

          <div className="discovery-stat">
            <span>Rejected by filters</span>
            <strong>
              {Object.values(rejectedCounts).reduce(
                (total, value) => total + Number(value || 0),
                0,
              )}
            </strong>
          </div>
        </div>
      )}

      {discoveredData?.source_errors?.length > 0 && (
        <div className="discover-error source-error">
          <AlertTriangle size={17} />
          Some job sources could not be reached. The results may be incomplete.
        </div>
      )}

      {loading ? (
        <div className="discover-loading">
          <div className="loading-orb">
            <Sparkles size={24} />
          </div>
          <h3>Finding your next opportunity</h3>
          <p>Checking job sources against your selected roles and locations.</p>
        </div>
      ) : filteredJobs.length > 0 ? (
        <div className="job-results-grid">
          {filteredJobs.map((job, index) => {
            const jobKey = job.application_url || job.source_id || job.title;
            return (
              <JobCard
                key={`${job.source}-${job.source_id || job.application_url || index}`}
                job={job}
                savedMatch={getSavedJobMatch(job)}
                busyAction={busyJobKey === jobKey}
                onViewDetails={setActiveModalJob}
                onSaveJob={handleSaveJob}
                onMatchJob={handleMatchJob}
              />
            );
          })}
        </div>
      ) : (
        <div className="discover-empty section-card">
          <div className="empty-icon">
            <Search size={24} />
          </div>
          <h3>
            {discoveredData ? "No matching jobs found" : "Ready to discover jobs?"}
          </h3>
          <p>
            {discoveredData
              ? "Try broadening your search or changing your selected roles and locations."
              : "Run a search to find relevant opportunities."}
          </p>
          <button
            className="secondary-button"
            onClick={runDiscovery}
            disabled={loading}>
            <RefreshCw size={15} /> Try again
          </button>
        </div>
      )}

      <p className="discover-disclaimer">
        Job listings are collected from external sources. Always verify
        requirements and eligibility on the employer's application page. A
        missing warning does not guarantee eligibility.
      </p>

      <JobDetailsModal
        job={activeModalJob}
        savedMatch={activeModalJob ? getSavedJobMatch(activeModalJob) : null}
        saving={
          activeModalJob &&
          busyJobKey ===
            (activeModalJob.application_url ||
              activeModalJob.source_id ||
              activeModalJob.title)
        }
        onClose={() => setActiveModalJob(null)}
        onSave={handleSaveJob}
        onMatch={handleMatchJob}
      />
    </div>
  );
}

export default DiscoverJobs;
