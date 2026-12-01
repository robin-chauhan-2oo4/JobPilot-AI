import { useState } from "react";
import {
  LayoutDashboard,
  FileUser,
  Search,
  Target,
  Bookmark,
  WandSparkles,
  Settings,
  ChevronDown,
  ArrowUpRight,
  Sparkles,
  Menu,
  X,
  Zap,
  CircleHelp,
  RefreshCw,
} from "lucide-react";
import "./App.css";
import { WorkspaceProvider } from "./context/WorkspaceContext";
import { useWorkspace } from "./hooks/useWorkspace";
import { formatDisplayName, getInitials } from "./utils/resumeMetrics";
import { WorkspaceModal } from "./components/WorkspaceModals";
import Dashboard from "./pages/Dashboard";
import Resume from "./pages/Resume";
import DiscoverJobs from "./pages/DiscoverJobs";
import SavedJobs from "./pages/SavedJobs";
import JobMatch from "./pages/JobMatch";
import ResumeTailoring from "./pages/ResumeTailoring";

const navigation = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "My Resume", icon: FileUser },
  { label: "Discover Jobs", icon: Search },
  { label: "AI Job Match", icon: Target },
  { label: "Saved Jobs", icon: Bookmark },
  { label: "Resume Tailoring", icon: WandSparkles },
];

function Sidebar({ open, setOpen, onOpenModal }) {
  const { activePage, setActivePage, savedJobs, resumeProfile } =
    useWorkspace();

  const displayName = resumeProfile?.name
    ? formatDisplayName(resumeProfile.name)
    : "JobPilot User";
  const initials = getInitials(resumeProfile?.name);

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
              {label === "Saved Jobs" && (
                <span className="nav-count">{savedJobs.length}</span>
              )}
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
            <button
              onClick={() => {
                setActivePage("Discover Jobs");
                setOpen(false);
              }}>
              Explore jobs <ArrowUpRight size={15} />
            </button>
          </div>

          <button
            className="nav-item"
            onClick={() => {
              onOpenModal("help");
              setOpen(false);
            }}>
            <CircleHelp size={19} />
            <span>Help & Support</span>
          </button>
          <button
            className="nav-item"
            onClick={() => {
              onOpenModal("settings");
              setOpen(false);
            }}>
            <Settings size={19} />
            <span>Settings</span>
          </button>

          <div
            className="sidebar-profile"
            role="button"
            tabIndex={0}
            onClick={() => {
              setActivePage("My Resume");
              setOpen(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                setActivePage("My Resume");
                setOpen(false);
              }
            }}>
            <div className="avatar">{initials}</div>
            <div className="profile-details">
              <strong>{displayName}</strong>
              <span>
                {resumeProfile ? "Resume loaded" : "No resume loaded"}
              </span>
            </div>
            <ChevronDown size={16} className="muted-icon" />
          </div>
        </div>
      </aside>
    </>
  );
}

function Header({ setOpen, onOpenModal }) {
  const { activePage, backendHealth, recheckBackendHealth, resumeProfile, navigateTo } =
    useWorkspace();

  const initials = getInitials(resumeProfile?.name);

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
        <button
          type="button"
          className={`status-pill status-pill-${backendHealth}`}
          onClick={recheckBackendHealth}
          title="Click to re-check backend connection">
          <span className="status-dot" />
          {backendHealth === "connected"
            ? "AI assistant ready"
            : backendHealth === "offline"
              ? "Backend offline"
              : "Connecting..."}
          {backendHealth === "offline" && <RefreshCw size={11} />}
        </button>

        <button
          className="icon-button"
          onClick={() => onOpenModal("help")}
          aria-label="Workflow guide"
          title="Workflow guide">
          <CircleHelp size={19} />
        </button>

        <button
          type="button"
          className="topbar-avatar"
          onClick={() => navigateTo("My Resume")}
          title="Go to My Resume">
          {initials}
        </button>
      </div>
    </header>
  );
}

function AppShell() {
  const { activePage } = useWorkspace();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [modalMode, setModalMode] = useState(null);

  const renderPage = () => {
    switch (activePage) {
      case "Overview":
        return <Dashboard />;
      case "My Resume":
        return <Resume />;
      case "Discover Jobs":
        return <DiscoverJobs />;
      case "AI Job Match":
        return <JobMatch />;
      case "Saved Jobs":
        return <SavedJobs />;
      case "Resume Tailoring":
        return <ResumeTailoring />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="app-shell">
      <Sidebar
        open={sidebarOpen}
        setOpen={setSidebarOpen}
        onOpenModal={setModalMode}
      />

      <main className="main-area">
        <Header setOpen={setSidebarOpen} onOpenModal={setModalMode} />
        <div className="page-content">{renderPage()}</div>
      </main>

      <WorkspaceModal mode={modalMode} onClose={() => setModalMode(null)} />
    </div>
  );
}

function App() {
  return (
    <WorkspaceProvider>
      <AppShell />
    </WorkspaceProvider>
  );
}

export default App;
