import { useCallback, useEffect, useState } from "react";
import { WorkspaceContext } from "./workspaceContextObject";
import { checkBackendHealth } from "../services/testApi";
import { getSavedJobs } from "../services/jobService";

const STORAGE_KEYS = {
  resumeProfile: "jobpilot.resumeProfile",
  resumeFilename: "jobpilot.resumeFilename",
  suggestedRoles: "jobpilot.suggestedRoles",
  lastMatch: "jobpilot.lastMatch",
  tailoredMap: "jobpilot.tailoredMap",
  activityLog: "jobpilot.activityLog",
};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    if (value === null || value === undefined) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function WorkspaceProvider({ children }) {
  const [activePage, setActivePage] = useState("Overview");
  const [backendHealth, setBackendHealth] = useState("checking");

  const [resumeProfile, setResumeProfileState] = useState(() =>
    readStorage(STORAGE_KEYS.resumeProfile, null),
  );
  const [resumeFilename, setResumeFilenameState] = useState(() =>
    readStorage(STORAGE_KEYS.resumeFilename, ""),
  );

  const [savedJobs, setSavedJobs] = useState([]);
  const [savedJobsLoading, setSavedJobsLoading] = useState(false);
  const [savedJobsError, setSavedJobsError] = useState("");

  const [discoveredData, setDiscoveredData] = useState(null);
  const [suggestedRoles, setSuggestedRolesState] = useState(() =>
    readStorage(STORAGE_KEYS.suggestedRoles, []),
  );

  const [selectedJobId, setSelectedJobId] = useState(null);
  const [lastMatch, setLastMatchState] = useState(() =>
    readStorage(STORAGE_KEYS.lastMatch, null),
  );
  const [tailoredByJob, setTailoredByJobState] = useState(() =>
    readStorage(STORAGE_KEYS.tailoredMap, {}),
  );
  const [activityLog, setActivityLogState] = useState(() =>
    readStorage(STORAGE_KEYS.activityLog, []),
  );

  const logActivity = useCallback((type, title, subtitle) => {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      title,
      subtitle,
      timestamp: new Date().toISOString(),
    };

    setActivityLogState((prev) => {
      const next = [entry, ...prev].slice(0, 12);
      writeStorage(STORAGE_KEYS.activityLog, next);
      return next;
    });
  }, []);

  const setResumeProfile = useCallback((profile, filename = "") => {
    setResumeProfileState(profile);
    writeStorage(STORAGE_KEYS.resumeProfile, profile);

    if (filename !== undefined) {
      setResumeFilenameState(filename);
      writeStorage(STORAGE_KEYS.resumeFilename, filename);
    }
  }, []);

  const setSuggestedRoles = useCallback((roles) => {
    setSuggestedRolesState(roles);
    writeStorage(STORAGE_KEYS.suggestedRoles, roles);
  }, []);

  const setLastMatch = useCallback((matchRecord) => {
    setLastMatchState(matchRecord);
    writeStorage(STORAGE_KEYS.lastMatch, matchRecord);
  }, []);

  const saveTailoredResume = useCallback((jobId, tailoredResume, jobMeta) => {
    setTailoredByJobState((prev) => {
      const next = {
        ...prev,
        [String(jobId)]: {
          jobId,
          tailoredResume,
          jobMeta,
          updatedAt: new Date().toISOString(),
        },
      };
      writeStorage(STORAGE_KEYS.tailoredMap, next);
      return next;
    });
  }, []);

  const recheckBackendHealth = useCallback(async () => {
    setBackendHealth("checking");
    try {
      await checkBackendHealth();
      setBackendHealth("connected");
    } catch {
      setBackendHealth("offline");
    }
  }, []);

  const refreshSavedJobs = useCallback(async () => {
    setSavedJobsLoading(true);
    setSavedJobsError("");
    try {
      const data = await getSavedJobs();
      const jobs = Array.isArray(data.jobs) ? data.jobs : [];
      setSavedJobs(jobs);
      return jobs;
    } catch (error) {
      setSavedJobsError(
        error.response?.data?.detail || "Could not load saved jobs.",
      );
      return [];
    } finally {
      setSavedJobsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    checkBackendHealth()
      .then(() => {
        if (active) setBackendHealth("connected");
      })
      .catch(() => {
        if (active) setBackendHealth("offline");
      });

    getSavedJobs()
      .then((data) => {
        if (active) {
          setSavedJobs(Array.isArray(data.jobs) ? data.jobs : []);
        }
      })
      .catch((error) => {
        if (active) {
          setSavedJobsError(
            error.response?.data?.detail || "Could not load saved jobs.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const navigateTo = useCallback((page, options = {}) => {
    if (options.jobId !== undefined) {
      setSelectedJobId(options.jobId);
    }
    setActivePage(page);
  }, []);

  const clearWorkspace = useCallback(() => {
    setResumeProfileState(null);
    setResumeFilenameState("");
    setSuggestedRolesState([]);
    setDiscoveredData(null);
    setSelectedJobId(null);
    setLastMatchState(null);
    setTailoredByJobState({});
    setActivityLogState([]);

    Object.values(STORAGE_KEYS).forEach((key) => writeStorage(key, null));
  }, []);

  return (
    <WorkspaceContext.Provider
      value={{
        activePage,
        setActivePage,
        navigateTo,
        backendHealth,
        recheckBackendHealth,
        resumeProfile,
        resumeFilename,
        setResumeProfile,
        savedJobs,
        savedJobsLoading,
        savedJobsError,
        refreshSavedJobs,
        discoveredData,
        setDiscoveredData,
        suggestedRoles,
        setSuggestedRoles,
        selectedJobId,
        setSelectedJobId,
        lastMatch,
        setLastMatch,
        tailoredByJob,
        saveTailoredResume,
        activityLog,
        logActivity,
        clearWorkspace,
      }}>
      {children}
    </WorkspaceContext.Provider>
  );
}
