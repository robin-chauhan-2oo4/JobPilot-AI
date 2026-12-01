export function getInitials(name) {
  if (!name || typeof name !== "string") return "JP";

  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "JP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatDisplayName(name) {
  if (!name || typeof name !== "string") return "JobPilot User";

  return name
    .trim()
    .split(/\s+/)
    .map((word) =>
      word === word.toUpperCase() && word.length > 2
        ? word[0] + word.slice(1).toLowerCase()
        : word,
    )
    .join(" ");
}

export function computeResumeHealth(profile) {
  if (!profile) {
    return {
      overall: 0,
      statusLabel: "No resume uploaded",
      headline: "Upload your resume to unlock AI insights.",
      description:
        "Add your PDF or DOCX resume to calculate profile strength, get role suggestions, and check job compatibility.",
      sections: [
        { label: "Skills & keywords", score: 0 },
        { label: "Experience", score: 0 },
        { label: "Projects", score: 0 },
        { label: "Profile & links", score: 0 },
      ],
    };
  }

  const skillsCount = Array.isArray(profile.skills) ? profile.skills.length : 0;
  const experienceList = Array.isArray(profile.experience)
    ? profile.experience
    : [];
  const projectsList = Array.isArray(profile.projects) ? profile.projects : [];
  const educationList = Array.isArray(profile.education)
    ? profile.education
    : [];

  const skillsScore = Math.min(100, Math.round((skillsCount / 12) * 100));

  const expBullets = experienceList.reduce(
    (sum, item) =>
      sum + (Array.isArray(item?.description) ? item.description.length : 0),
    0,
  );
  const experienceScore =
    experienceList.length === 0
      ? 20
      : Math.min(100, 50 + experienceList.length * 20 + expBullets * 5);

  const projBullets = projectsList.reduce(
    (sum, item) =>
      sum + (Array.isArray(item?.description) ? item.description.length : 0),
    0,
  );
  const projectsScore =
    projectsList.length === 0
      ? 0
      : Math.min(100, 40 + projectsList.length * 20 + projBullets * 4);

  const contactItems = [
    profile.name,
    profile.email,
    profile.phone,
    profile.location,
    profile.summary,
    profile.linkedin,
    profile.github,
    educationList.length > 0 ? "edu" : "",
  ].filter((item) => Boolean(String(item || "").trim())).length;

  const profileLinksScore = Math.round((contactItems / 8) * 100);

  const overall = Math.round(
    skillsScore * 0.3 +
      experienceScore * 0.25 +
      projectsScore * 0.25 +
      profileLinksScore * 0.2,
  );

  let statusLabel = "Needs attention";
  let headline = "Add more details to boost your profile.";
  let description =
    "Adding measurable project bullets, skills, and links helps AI matching and tailoring perform better.";

  if (overall >= 80) {
    statusLabel = "Strong foundation";
    headline = "Your profile is looking strong.";
    description =
      "Your skills, projects, and experience are ready for AI job matching and tailored resume generation.";
  } else if (overall >= 55) {
    statusLabel = "Good momentum";
    headline = "Your profile is taking shape.";
    description =
      "A few extra project metrics or tailored keywords can make your resume stand out to recruiters.";
  }

  return {
    overall,
    statusLabel,
    headline,
    description,
    sections: [
      { label: "Skills & keywords", score: skillsScore },
      { label: "Experience", score: experienceScore },
      { label: "Projects", score: projectsScore },
      { label: "Profile & links", score: profileLinksScore },
    ],
  };
}

export function buildJobDescriptionText(rawJob) {
  if (!rawJob) return "";

  const stripHtml = (value) => {
    const withoutTags = String(value || "").replace(/<[^>]*>/g, " ");
    if (typeof DOMParser !== "undefined") {
      const doc = new DOMParser().parseFromString(withoutTags, "text/html");
      return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
    }
    return withoutTags.replace(/\s+/g, " ").trim();
  };

  const parts = [
    rawJob.title ? `Job Title: ${rawJob.title}` : "",
    rawJob.company ? `Company: ${rawJob.company}` : "",
    rawJob.location ? `Location: ${rawJob.location}` : "",
    rawJob.employment_type ? `Employment Type: ${rawJob.employment_type}` : "",
    rawJob.seniority ? `Seniority: ${rawJob.seniority}` : "",
    rawJob.summary ? `Summary: ${stripHtml(rawJob.summary)}` : "",
    rawJob.description ? `Description: ${stripHtml(rawJob.description)}` : "",
  ].filter(Boolean);

  return parts.join("\n\n");
}
