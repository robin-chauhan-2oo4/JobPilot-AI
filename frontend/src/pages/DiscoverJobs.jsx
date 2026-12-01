import { useCallback, useEffect, useMemo, useState } from "react";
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
} from "lucide-react";

import { discoverJobs } from "../services/jobService";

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

  // Handle salary returned as plain text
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

  // No salary amount available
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

function JobCard({ job }) {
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
          {job.is_remote ?
            job.location?.toLowerCase().includes("india") ?
              "Remote · India eligible"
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

      {job.summary && <p className="job-description">{job.summary}</p>}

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

      <div className="job-card-footer">
        <span className="job-posted">
          Posted: {formatDate(job.posted_date)}
        </span>

        <a
          className="job-apply-button"
          href={job.application_url}
          target="_blank"
          rel="noopener noreferrer">
          Apply now <ExternalLink size={15} />
        </a>
      </div>
    </article>
  );
}

function DiscoverJobs() {
  const [roles, setRoles] = useState(DEFAULT_ROLES);
  const [locations, setLocations] = useState(DEFAULT_LOCATIONS);
  const [roleInput, setRoleInput] = useState("");
  const [search, setSearch] = useState("");
  const [workMode, setWorkMode] = useState("All");

  const [jobs, setJobs] = useState([]);
  const [resultInfo, setResultInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);

  const runDiscovery = useCallback(async () => {
    if (!roles.length || !locations.length) {
      setError("Select at least one job role and one location.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const result = await discoverJobs(roles, locations);

      setJobs(Array.isArray(result.jobs) ? result.jobs : []);
      console.log(
        "SALARY DATA:",
        result.jobs.map((job) => ({
          company: job.company,
          salary: job.salary,
        })),
      );
      setResultInfo(result);
      setHasSearched(true);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to discover jobs. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [roles, locations]);

  useEffect(() => {
    runDiscovery();
  }, [runDiscovery]);

  const toggleItem = (item, list, setter) => {
    setter(
      list.includes(item) ?
        list.filter((value) => value !== item)
      : [...list, item],
    );
  };

  const addRole = () => {
    const value = roleInput.trim();

    if (
      !value ||
      roles.some((role) => role.toLowerCase() === value.toLowerCase())
    ) {
      return;
    }

    setRoles((current) => [...current, value]);
    setRoleInput("");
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

  const sourceCounts = resultInfo?.source_counts || {};
  const rejectedCounts = resultInfo?.rejected_counts || {};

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
              onClick={addRole}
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
            {["Faridabad", "Gurugram", "Delhi", "Noida"].map((location) => (
              <button
                type="button"
                className={`filter-chip ${
                  locations.includes(location) ? "selected" : ""
                }`}
                key={location}
                onClick={() => toggleItem(location, locations, setLocations)}>
                {locations.includes(location) ? "Selected" : "+ Add"} {location}
              </button>
            ))}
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

        <button
          className="primary-button discover-search-button"
          onClick={runDiscovery}
          disabled={loading || !roles.length || !locations.length}>
          <Sparkles size={17} />
          Discover matching jobs
        </button>
      </section>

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
            {loading ?
              "Searching available job sources..."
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

      {resultInfo && (
        <div className="discovery-stats">
          <div className="discovery-stat">
            <span>Jobs found</span>
            <strong>{resultInfo.total_jobs ?? jobs.length}</strong>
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

      {resultInfo?.source_errors?.length > 0 && (
        <div className="discover-error source-error">
          <AlertTriangle size={17} />
          Some job sources could not be reached. The results may be incomplete.
        </div>
      )}

      {loading ?
        <div className="discover-loading">
          <div className="loading-orb">
            <Sparkles size={24} />
          </div>
          <h3>Finding your next opportunity</h3>
          <p>Checking job sources against your selected roles and locations.</p>
        </div>
      : filteredJobs.length > 0 ?
        <div className="job-results-grid">
          {filteredJobs.map((job, index) => (
            <JobCard
              key={`${job.source}-${job.source_id || job.application_url || index}`}
              job={job}
            />
          ))}
        </div>
      : <div className="discover-empty section-card">
          <div className="empty-icon">
            <Search size={24} />
          </div>
          <h3>
            {hasSearched ? "No matching jobs found" : "Ready to discover jobs?"}
          </h3>
          <p>
            {hasSearched ?
              "Try broadening your search or changing your selected roles and locations."
            : "Run a search to find relevant opportunities."}
          </p>
          <button
            className="secondary-button"
            onClick={runDiscovery}
            disabled={loading}>
            <RefreshCw size={15} /> Try again
          </button>
        </div>
      }

      <p className="discover-disclaimer">
        Job listings are collected from external sources. Always verify
        requirements and eligibility on the employer's application page. A
        missing warning does not guarantee eligibility.
      </p>
    </div>
  );
}

export default DiscoverJobs;
