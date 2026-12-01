import { checkBackendHealth } from "./services/testApi";

import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  FileUser,
  Search,
  Target,
  Bookmark,
  WandSparkles,
  Settings,
  Bell,
  ChevronDown,
  ArrowUpRight,
  BriefcaseBusiness,
  Send,
  Sparkles,
  TrendingUp,
  Clock3,
  Plus,
  Menu,
  X,
  Zap,
  CircleHelp,
} from "lucide-react";
import "./App.css";
import Resume from "./pages/Resume";
import DiscoverJobs from "./pages/DiscoverJobs";

const navigation = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "My Resume", icon: FileUser },
  { label: "Discover Jobs", icon: Search },
  { label: "AI Job Match", icon: Target },
  { label: "Saved Jobs", icon: Bookmark },
  { label: "Resume Tailoring", icon: WandSparkles },
];

const stats = [
  {
    label: "Jobs discovered",
    value: "128",
    change: "+12 this week",
    icon: BriefcaseBusiness,
  },
  {
    label: "Strong matches",
    value: "24",
    change: "Based on your resume",
    icon: Target,
  },
  {
    label: "Applications sent",
    value: "08",
    change: "Keep the momentum",
    icon: Send,
  },
  {
    label: "Profile strength",
    value: "86%",
    change: "Looking good",
    icon: TrendingUp,
  },
];

const recommendedJobs = [
  {
    role: "Frontend Developer",
    company: "TechNova Solutions",
    location: "Gurugram · Hybrid",
    match: 94,
    type: "Full-time",
    initials: "TN",
  },
  {
    role: "MERN Stack Developer",
    company: "PixelCraft Technologies",
    location: "Noida · On-site",
    match: 89,
    type: "Full-time",
    initials: "PC",
  },
  {
    role: "Junior React Developer",
    company: "CloudBridge",
    location: "Remote · India",
    match: 85,
    type: "Full-time",
    initials: "CB",
  },
];

function Sidebar({ activePage, setActivePage, open, setOpen }) {
  return (
    <>
      {open && (
        <button
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}

      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <Zap size={21} fill="currentColor" />
          </div>
          <div>
            <div className="brand-name">
              jobpilot<span>.ai</span>
            </div>
            <div className="brand-caption">YOUR CAREER COPILOT</div>
          </div>
          <button
            className="icon-button sidebar-close"
            onClick={() => setOpen(false)}
            aria-label="Close menu">
            <X size={19} />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="nav-list">
          {navigation.map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={`nav-item ${activePage === label ? "active" : ""}`}
              onClick={() => {
                setActivePage(label);
                setOpen(false);
              }}>
              <Icon size={19} strokeWidth={1.8} />
              <span>{label}</span>
              {label === "Saved Jobs" && <span className="nav-count">8</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <div className="upgrade-icon">
              <Sparkles size={18} />
            </div>
            <div className="upgrade-title">Your next move starts here.</div>
            <p>Let AI help you find opportunities that fit your potential.</p>
            <button onClick={() => setActivePage("Discover Jobs")}>
              Explore jobs <ArrowUpRight size={15} />
            </button>
          </div>

          <button className="nav-item">
            <CircleHelp size={19} />
            <span>Help & Support</span>
          </button>
          <button className="nav-item">
            <Settings size={19} />
            <span>Settings</span>
          </button>

          <div className="sidebar-profile">
            <div className="avatar">RC</div>
            <div className="profile-details">
              <strong>Robin Chauhan</strong>
              <span>Free workspace</span>
            </div>
            <ChevronDown size={16} className="muted-icon" />
          </div>
        </div>
      </aside>
    </>
  );
}

function Header({ activePage, setOpen }) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          className="icon-button mobile-menu"
          onClick={() => setOpen(true)}
          aria-label="Open navigation">
          <Menu size={21} />
        </button>
        <div className="breadcrumb">
          <span>Workspace</span>
          <span className="breadcrumb-divider">/</span>
          <strong>{activePage}</strong>
        </div>
      </div>

      <div className="topbar-actions">
        <div className="status-pill">
          <span className="status-dot" />
          AI assistant ready
        </div>
        <button
          className="icon-button notification-button"
          aria-label="Notifications">
          <Bell size={19} />
          <span className="notification-dot" />
        </button>
        <div className="topbar-avatar">RC</div>
      </div>
    </header>
  );
}

function Dashboard() {
  return (
    <>
      <section className="welcome-section">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" />
            YOUR CAREER, IN MOTION
          </div>
          <h1>
            Good morning, Robin <span className="wave">✳</span>
          </h1>
          <p className="welcome-subtitle">
            Your next opportunity could be closer than you think. Let's make it
            happen.
          </p>
        </div>

        <button className="primary-button">
          <Sparkles size={17} />
          Find my next role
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
              <button className="text-button">
                View resume <ArrowUpRight size={15} />
              </button>
            </div>

            <div className="resume-content">
              <div className="score-ring">
                <div className="score-ring-inner">
                  <strong>86</strong>
                  <span>/ 100</span>
                </div>
              </div>
              <div className="resume-info">
                <div className="resume-status">
                  <span className="status-dot" />
                  Strong foundation
                </div>
                <h3>Your profile is looking good.</h3>
                <p>
                  A few improvements could make your resume stand out to more
                  recruiters.
                </p>
                <button className="secondary-button">
                  Improve my resume <ArrowUpRight size={15} />
                </button>
              </div>
            </div>

            <div className="progress-list">
              <div className="progress-row">
                <span>Skills & keywords</span>
                <div className="progress-track">
                  <span style={{ width: "92%" }} />
                </div>
                <strong>92%</strong>
              </div>
              <div className="progress-row">
                <span>Experience</span>
                <div className="progress-track">
                  <span style={{ width: "84%" }} />
                </div>
                <strong>84%</strong>
              </div>
              <div className="progress-row">
                <span>Projects</span>
                <div className="progress-track">
                  <span style={{ width: "78%" }} />
                </div>
                <strong>78%</strong>
              </div>
            </div>
          </article>

          <article className="section-card jobs-card">
            <div className="section-heading">
              <div>
                <div className="eyebrow">CURATED FOR YOU</div>
                <h2>Recommended opportunities</h2>
              </div>
              <button className="text-button">
                View all <ArrowUpRight size={15} />
              </button>
            </div>

            <div className="jobs-list">
              {recommendedJobs.map((job) => (
                <div className="job-row" key={job.company}>
                  <div className="company-logo">{job.initials}</div>
                  <div className="job-details">
                    <h3>{job.role}</h3>
                    <p>{job.company}</p>
                    <span className="job-location">{job.location}</span>
                  </div>
                  <div className="job-match">
                    <strong>{job.match}%</strong>
                    <span>match</span>
                  </div>
                  <button
                    className="icon-button job-open"
                    aria-label={`View ${job.role}`}>
                    <ArrowUpRight size={18} />
                  </button>
                </div>
              ))}
            </div>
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
              Get personalized job recommendations, understand your match score,
              and tailor your resume with AI.
            </p>
            <button
              onClick={() => window.dispatchEvent(new Event("open-ai-match"))}>
              Explore AI tools <ArrowUpRight size={16} />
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
              <div className="activity-item">
                <div className="activity-icon cyan">
                  <FileUser size={16} />
                </div>
                <div>
                  <strong>Resume uploaded</strong>
                  <span>Your profile is ready for analysis</span>
                  <small>Recently</small>
                </div>
              </div>
              <div className="activity-item">
                <div className="activity-icon violet">
                  <Target size={16} />
                </div>
                <div>
                  <strong>Match analysis completed</strong>
                  <span>Your skills have been evaluated</span>
                  <small>Recently</small>
                </div>
              </div>
              <div className="activity-item">
                <div className="activity-icon blue">
                  <Bookmark size={16} />
                </div>
                <div>
                  <strong>Jobs saved</strong>
                  <span>Your shortlist is taking shape</span>
                  <small>Recently</small>
                </div>
              </div>
            </div>
          </article>

          <article className="tip-card">
            <div className="tip-icon">
              <Zap size={17} />
            </div>
            <div>
              <strong>Pro tip</strong>
              <p>
                Tailor your resume to each role. Relevant keywords can help
                recruiters understand your experience.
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

function PlaceholderPage({ page }) {
  const pageInfo = {
    "My Resume": [
      "Your resume, reimagined.",
      "Upload and manage your professional profile.",
    ],
    "Discover Jobs": [
      "Find work that fits your ambition.",
      "Explore opportunities matched to your skills and goals.",
    ],
    "AI Job Match": [
      "Know where you stand.",
      "Understand your strengths and gaps against a job description.",
    ],
    "Saved Jobs": [
      "Your shortlist, all in one place.",
      "Keep track of the opportunities worth pursuing.",
    ],
    "Resume Tailoring": [
      "Make every application count.",
      "Adapt your resume to the role with AI assistance.",
    ],
  };

  const [title, subtitle] = pageInfo[page] || [
    "Coming soon",
    "Your workspace is ready.",
  ];

  return (
    <div className="placeholder-page">
      <div className="placeholder-icon">
        <Sparkles size={25} />
      </div>
      <div className="eyebrow">JOBPILOT AI WORKSPACE</div>
      <h1>{title}</h1>
      <p>{subtitle}</p>
      <div className="placeholder-note">
        <Zap size={16} /> We're building this experience next.
      </div>
    </div>
  );
}

function App() {
  const [activePage, setActivePage] = useState("Overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navigateToMatch = () => setActivePage("AI Job Match");

  useEffect(() => {
    const handleAiMatch = () => setActivePage("AI Job Match");

    window.addEventListener("open-ai-match", handleAiMatch);

    return () => {
      window.removeEventListener("open-ai-match", handleAiMatch);
    };
  }, []);

  useEffect(() => {
    checkBackendHealth()
      .then((data) => console.log("Backend connected:", data))
      .catch((error) => console.error("Backend connection failed:", error));
  }, []);

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
        open={sidebarOpen}
        setOpen={setSidebarOpen}
      />

      <main className="main-area">
        <Header activePage={activePage} setOpen={setSidebarOpen} />
        <div className="page-content">
          {activePage === "Overview" ?
            <Dashboard />
          : activePage === "My Resume" ?
            <Resume />
          : activePage === "Discover Jobs" ?
            <DiscoverJobs />
          : <PlaceholderPage page={activePage} />}
        </div>
      </main>
    </div>
  );
}

export default App;
