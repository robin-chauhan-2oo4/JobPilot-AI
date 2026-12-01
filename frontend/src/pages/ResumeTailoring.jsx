import { useEffect, useMemo, useState } from "react";
import {
  WandSparkles,
  Download,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  FileUser,
  Bookmark,
  Columns2,
  Pencil,
  Sparkles,
  Plus,
  X,
} from "lucide-react";
import {
  downloadResumeDocx,
  tailorResume,
} from "../services/resumeService";
import { analyzeAndSaveJob } from "../services/jobService";
import { useWorkspace } from "../hooks/useWorkspace";

function BulletDiffList({ items }) {
  if (!Array.isArray(items) || items.length === 0) {
    return <p className="profile-empty">None listed</p>;
  }
  return (
    <ul className="saved-bullets">
      {items.map((item, idx) => (
        <li key={idx}>{item}</li>
      ))}
    </ul>
  );
}

function ResumeTailoring() {
  const {
    resumeProfile,
    savedJobs,
    refreshSavedJobs,
    selectedJobId,
    setSelectedJobId,
    tailoredByJob,
    saveTailoredResume,
    navigateTo,
    logActivity,
  } = useWorkspace();

  const [showPasteJd, setShowPasteJd] = useState(false);
  const [jdText, setJdText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");

  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [viewMode, setViewMode] = useState("compare"); // "compare" | "edit"
  const [newSkill, setNewSkill] = useState("");

  useEffect(() => {
    if (
      savedJobs.length > 0 &&
      !savedJobs.some((job) => job.id === selectedJobId)
    ) {
      setSelectedJobId(savedJobs[0].id);
    }
  }, [savedJobs, selectedJobId, setSelectedJobId]);

  const activeJob = useMemo(
    () => savedJobs.find((job) => job.id === selectedJobId) || null,
    [savedJobs, selectedJobId],
  );

  const cachedEntry = activeJob ? tailoredByJob[String(activeJob.id)] : null;
  const editableTailored = cachedEntry?.tailoredResume || null;

  const handleTailor = async () => {
    if (!resumeProfile) {
      setError("Please upload your resume in My Resume first.");
      return;
    }

    setError("");
    setNotice("");
    setLoading(true);

    try {
      let targetJob = activeJob;

      if (showPasteJd) {
        const trimmed = jdText.trim();
        if (trimmed.length < 50) {
          setError(
            `Please enter at least 50 characters for the job description (currently ${trimmed.length}).`,
          );
          setLoading(false);
          return;
        }
        const savedRes = await analyzeAndSaveJob(
          trimmed,
          sourceUrl.trim() || null,
        );
        const updatedJobs = await refreshSavedJobs();
        targetJob =
          updatedJobs.find((j) => j.id === savedRes.job_id) || {
            id: savedRes.job_id,
            job_title: savedRes.job?.job_title,
            company: savedRes.job?.company,
            extracted_data: savedRes.job,
          };
        setSelectedJobId(savedRes.job_id);
        setShowPasteJd(false);
        setJdText("");
        setSourceUrl("");
      }

      if (!targetJob?.id) {
        setError("Please select a saved job or paste a new job description.");
        setLoading(false);
        return;
      }

      const result = await tailorResume(resumeProfile, targetJob.id);
      const tailored = result.tailored_resume;

      saveTailoredResume(targetJob.id, tailored, {
        job_title: targetJob.job_title || targetJob.extracted_data?.job_title,
        company: targetJob.company || targetJob.extracted_data?.company,
      });

      setNotice(
        `Resume tailored for ${targetJob.job_title || targetJob.extracted_data?.job_title || `Job #${targetJob.id}`}.`,
      );
      logActivity(
        "tailor",
        "Tailored resume generated",
        `${targetJob.job_title || targetJob.extracted_data?.job_title || "Role"} at ${targetJob.company || targetJob.extracted_data?.company || "Company"}`,
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Resume tailoring failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadDocx = async () => {
    if (!editableTailored) return;
    setDownloading(true);
    setError("");
    try {
      const roleSlug = (
        activeJob?.job_title ||
        activeJob?.extracted_data?.job_title ||
        "Tailored"
      )
        .trim()
        .replace(/[^a-z0-9]+/gi, "_");
      const filename = `${roleSlug}_Resume.docx`;
      await downloadResumeDocx(editableTailored, filename);
      logActivity("tailor", "Downloaded tailored DOCX", filename);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Could not generate DOCX document.",
      );
    } finally {
      setDownloading(false);
    }
  };

  const persistEditedTailored = (updated) => {
    if (activeJob?.id) {
      saveTailoredResume(activeJob.id, updated, {
        job_title: activeJob.job_title || activeJob.extracted_data?.job_title,
        company: activeJob.company || activeJob.extracted_data?.company,
      });
    }
  };

  return (
    <div className="tailor-page">
      <div className="discover-heading">
        <div>
          <div className="eyebrow">ATS OPTIMIZATION & DOCX EXPORT</div>
          <h1>Resume Tailoring</h1>
          <p>
            Adapt your summary, skill ordering, and experience bullets to a
            specific saved job, then export an ATS-ready Word document.
          </p>
        </div>

        {editableTailored && (
          <button
            type="button"
            className="primary-button"
            disabled={downloading}
            onClick={handleDownloadDocx}>
            {downloading ? (
              <LoaderCircle className="spin" size={16} />
            ) : (
              <Download size={16} />
            )}
            Download Tailored DOCX
          </button>
        )}
      </div>

      {/* SETUP CONTROLS */}
      <section className="section-card tailor-setup-card">
        <div className="match-setup-grid" style={{ marginBottom: 16 }}>
          <div className="tailor-box">
            <div className="match-card-title">
              <FileUser size={17} />
              <h3>Active resume</h3>
            </div>
            {resumeProfile ? (
              <div className="tailor-resume-pill">
                <div>
                  <strong>{resumeProfile.name || "Resume loaded"}</strong>
                  <span>
                    {resumeProfile.skills?.length || 0} skills ·{" "}
                    {resumeProfile.experience?.length || 0} experience ·{" "}
                    {resumeProfile.projects?.length || 0} projects
                  </span>
                </div>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => navigateTo("My Resume")}>
                  Edit original
                </button>
              </div>
            ) : (
              <div className="empty-inline-box">
                <p>Upload your resume first to enable AI tailoring.</p>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => navigateTo("My Resume")}>
                  Go to My Resume
                </button>
              </div>
            )}
          </div>

          <div className="tailor-box">
            <div className="match-card-title-row">
              <div className="match-card-title">
                <Bookmark size={17} />
                <h3>Target saved job</h3>
              </div>
              <button
                type="button"
                className="text-button"
                onClick={() => setShowPasteJd((prev) => !prev)}>
                {showPasteJd ? "Choose saved job" : "+ Paste new JD"}
              </button>
            </div>

            {showPasteJd ? (
              <div className="jd-form">
                <label className="editor-field">
                  <span>Job description (min 50 chars)</span>
                  <textarea
                    rows={4}
                    value={jdText}
                    onChange={(e) => setJdText(e.target.value)}
                    placeholder="Paste job description to analyze, save, and tailor against..."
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
            ) : savedJobs.length > 0 ? (
              <div className="editor-field">
                <select
                  className="workspace-select"
                  value={activeJob?.id || ""}
                  onChange={(e) => setSelectedJobId(Number(e.target.value))}>
                  {savedJobs.map((job) => (
                    <option key={job.id} value={job.id}>
                      #{job.id} —{" "}
                      {job.job_title ||
                        job.extracted_data?.job_title ||
                        "Untitled"}{" "}
                      ({job.company || job.extracted_data?.company || "Company N/A"})
                    </option>
                  ))}
                </select>
                {activeJob && (
                  <small className="filter-hint">
                    Target skills:{" "}
                    {(activeJob.extracted_data?.required_skills || [])
                      .slice(0, 6)
                      .join(", ") || "None extracted"}
                  </small>
                )}
              </div>
            ) : (
              <div className="empty-inline-box">
                <p>No saved jobs yet. Click "+ Paste new JD" above to add one.</p>
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="resume-error" style={{ marginBottom: 14 }}>
            <AlertCircle size={16} /> {error}
          </div>
        )}

        {notice && (
          <div className="job-eligible" style={{ marginBottom: 14 }}>
            <CheckCircle2 size={16} />
            <span>{notice}</span>
          </div>
        )}

        <div className="tailor-action-row">
          <button
            type="button"
            className="primary-button"
            disabled={loading || !resumeProfile}
            onClick={handleTailor}>
            {loading ? (
              <>
                <LoaderCircle className="spin" size={16} />
                Tailoring resume with AI...
              </>
            ) : (
              <>
                <WandSparkles size={16} />
                {editableTailored ? "Re-tailor resume" : "Tailor resume for this job"}
              </>
            )}
          </button>

          {editableTailored && (
            <div className="segmented-toggle">
              <button
                type="button"
                className={viewMode === "compare" ? "active" : ""}
                onClick={() => setViewMode("compare")}>
                <Columns2 size={14} /> Compare Original vs Tailored
              </button>
              <button
                type="button"
                className={viewMode === "edit" ? "active" : ""}
                onClick={() => setViewMode("edit")}>
                <Pencil size={14} /> Edit Before Export
              </button>
            </div>
          )}
        </div>
      </section>

      {editableTailored && (
        viewMode === "compare" ? (
          <div className="tailor-compare-stack">
            {/* SUMMARY COMPARISON */}
            <section className="section-card">
              <div className="eyebrow">PROFESSIONAL SUMMARY</div>
              <div className="compare-grid">
                <div className="compare-col">
                  <h4>Original</h4>
                  <p className="profile-text">
                    {resumeProfile?.summary || "Not provided"}
                  </p>
                </div>
                <div className="compare-col tailored">
                  <h4>
                    <Sparkles size={13} /> Tailored for{" "}
                    {activeJob?.job_title || "Target Role"}
                  </h4>
                  <p className="profile-text">
                    {editableTailored.summary || "Not provided"}
                  </p>
                </div>
              </div>
            </section>

            {/* SKILLS COMPARISON */}
            <section className="section-card">
              <div className="eyebrow">SKILLS PRIORITIZATION</div>
              <div className="compare-grid">
                <div className="compare-col">
                  <h4>Original order</h4>
                  <div className="profile-chips">
                    {(resumeProfile?.skills || []).map((skill, idx) => (
                      <span className="profile-chip" key={idx}>
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="compare-col tailored">
                  <h4>Tailored order</h4>
                  <div className="profile-chips">
                    {(editableTailored.skills || []).map((skill, idx) => {
                      const isJobReq = (
                        activeJob?.extracted_data?.required_skills || []
                      ).some(
                        (req) => req.toLowerCase() === skill.toLowerCase(),
                      );
                      return (
                        <span
                          className={`profile-chip ${isJobReq ? "highlighted" : ""}`}
                          key={idx}>
                          {skill}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* EXPERIENCE COMPARISON */}
            {(editableTailored.experience || []).length > 0 && (
              <section className="section-card">
                <div className="eyebrow">WORK EXPERIENCE</div>
                <div className="compare-grid">
                  <div className="compare-col">
                    <h4>Original</h4>
                    {(resumeProfile?.experience || []).map((exp, idx) => (
                      <div className="compare-item-block" key={idx}>
                        <strong>
                          {exp.position} · {exp.company}
                        </strong>
                        <small>{exp.duration}</small>
                        <BulletDiffList items={exp.description} />
                      </div>
                    ))}
                  </div>
                  <div className="compare-col tailored">
                    <h4>Tailored</h4>
                    {(editableTailored.experience || []).map((exp, idx) => (
                      <div className="compare-item-block" key={idx}>
                        <strong>
                          {exp.position} · {exp.company}
                        </strong>
                        <small>{exp.duration}</small>
                        <BulletDiffList items={exp.description} />
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* PROJECTS COMPARISON */}
            {(editableTailored.projects || []).length > 0 && (
              <section className="section-card">
                <div className="eyebrow">PROJECTS</div>
                <div className="compare-grid">
                  <div className="compare-col">
                    <h4>Original</h4>
                    {(resumeProfile?.projects || []).map((proj, idx) => (
                      <div className="compare-item-block" key={idx}>
                        <strong>{proj.name}</strong>
                        <BulletDiffList items={proj.description} />
                      </div>
                    ))}
                  </div>
                  <div className="compare-col tailored">
                    <h4>Tailored</h4>
                    {(editableTailored.projects || []).map((proj, idx) => (
                      <div className="compare-item-block" key={idx}>
                        <strong>{proj.name}</strong>
                        <BulletDiffList items={proj.description} />
                        {proj.technologies?.length > 0 && (
                          <div className="profile-chips" style={{ marginTop: 8 }}>
                            {proj.technologies.map((tech, tIdx) => (
                              <span className="profile-chip" key={tIdx}>
                                {tech}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            <section className="section-card tailor-export-footer">
              <div>
                <h3>Ready to export</h3>
                <p>
                  Preserved LinkedIn ({editableTailored.linkedin || "N/A"}) &
                  GitHub ({editableTailored.github || "N/A"}) links, education,
                  certifications, and awards.
                </p>
              </div>
              <button
                type="button"
                className="primary-button"
                disabled={downloading}
                onClick={handleDownloadDocx}>
                {downloading ? (
                  <LoaderCircle className="spin" size={16} />
                ) : (
                  <Download size={16} />
                )}
                Download Tailored DOCX
              </button>
            </section>
          </div>
        ) : (
          <section className="section-card">
            <div className="section-heading" style={{ marginBottom: 16 }}>
              <div>
                <div className="eyebrow">FINE-TUNE BEFORE EXPORT</div>
                <h2>Edit tailored resume</h2>
              </div>
              <button
                type="button"
                className="primary-button"
                disabled={downloading}
                onClick={handleDownloadDocx}>
                {downloading ? (
                  <LoaderCircle className="spin" size={15} />
                ) : (
                  <Download size={15} />
                )}
                Download DOCX
              </button>
            </div>

            <div className="resume-editor">
              <label className="editor-field">
                <span>Tailored professional summary</span>
                <textarea
                  rows={4}
                  value={editableTailored.summary || ""}
                  onChange={(e) =>
                    persistEditedTailored({
                      ...editableTailored,
                      summary: e.target.value,
                    })
                  }
                />
              </label>

              <div className="editor-field">
                <span>Prioritized skills (click to remove)</span>
                <div className="profile-chips">
                  {(editableTailored.skills || []).map((skill, idx) => (
                    <button
                      type="button"
                      key={`${skill}-${idx}`}
                      className="filter-chip active"
                      onClick={() =>
                        persistEditedTailored({
                          ...editableTailored,
                          skills: editableTailored.skills.filter(
                            (_, i) => i !== idx,
                          ),
                        })
                      }>
                      {skill} <X size={12} />
                    </button>
                  ))}
                </div>
                <div className="role-add-row">
                  <input
                    value={newSkill}
                    onChange={(e) => setNewSkill(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const val = newSkill.trim();
                        if (val) {
                          persistEditedTailored({
                            ...editableTailored,
                            skills: [...(editableTailored.skills || []), val],
                          });
                          setNewSkill("");
                        }
                      }
                    }}
                    placeholder="Add skill..."
                  />
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      const val = newSkill.trim();
                      if (val) {
                        persistEditedTailored({
                          ...editableTailored,
                          skills: [...(editableTailored.skills || []), val],
                        });
                        setNewSkill("");
                      }
                    }}>
                    <Plus size={14} /> Add
                  </button>
                </div>
              </div>

              {(editableTailored.experience || []).map((exp, idx) => (
                <div className="editor-subcard" key={idx}>
                  <strong>
                    {exp.position} · {exp.company} ({exp.duration})
                  </strong>
                  <label className="editor-field" style={{ marginTop: 10 }}>
                    <span>Bullets (one per line)</span>
                    <textarea
                      rows={4}
                      value={(exp.description || []).join("\n")}
                      onChange={(e) => {
                        const nextExp = [...editableTailored.experience];
                        nextExp[idx] = {
                          ...nextExp[idx],
                          description: e.target.value
                            .split("\n")
                            .map((line) => line.trim())
                            .filter(Boolean),
                        };
                        persistEditedTailored({
                          ...editableTailored,
                          experience: nextExp,
                        });
                      }}
                    />
                  </label>
                </div>
              ))}

              {(editableTailored.projects || []).map((proj, idx) => (
                <div className="editor-subcard" key={idx}>
                  <strong>{proj.name}</strong>
                  <label className="editor-field" style={{ marginTop: 10 }}>
                    <span>Bullets (one per line)</span>
                    <textarea
                      rows={4}
                      value={(proj.description || []).join("\n")}
                      onChange={(e) => {
                        const nextProj = [...editableTailored.projects];
                        nextProj[idx] = {
                          ...nextProj[idx],
                          description: e.target.value
                            .split("\n")
                            .map((line) => line.trim())
                            .filter(Boolean),
                        };
                        persistEditedTailored({
                          ...editableTailored,
                          projects: nextProj,
                        });
                      }}
                    />
                  </label>
                </div>
              ))}
            </div>
          </section>
        )
      )}
    </div>
  );
}

export default ResumeTailoring;
