import { BadgeCheck, Leaf, RotateCcw } from "lucide-react"

const navigation = {
  farmer: [
    { id: "find", label: "Find inputs" },
    { id: "report", label: "Report crop issue" },
    { id: "reservations", label: "My reservations" },
    { id: "profile", label: "Profile" },
  ],
  agrovet: [
    { id: "overview", label: "Overview" },
    { id: "inventory", label: "Inventory" },
    { id: "reservations", label: "Reservations" },
    { id: "shop", label: "Shop profile" },
  ],
  admin: [
    { id: "overview", label: "Overview" },
    { id: "shops", label: "Shops" },
    { id: "products", label: "Products" },
    { id: "reservations", label: "Reservations & issues" },
  ],
}

const roleNames = {
  farmer: "Farmer",
  agrovet: "Agrovet owner",
  admin: "Admin",
}

export default function AppShell({ role, setRole, activeTab, setActiveTab, children, onReset }) {
  const navItems = navigation[role]
  const selectedTab = activeTab === "confirmation" ? "find" : activeTab

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#main-content" onClick={(event) => event.preventDefault()} aria-label="MALI home">
            <span className="brand-mark"><Leaf size={21} strokeWidth={2.2} aria-hidden="true" /></span>
            <span className="brand-word">mali<span>.</span></span>
          </a>
          <nav className="desktop-nav" aria-label={`${roleNames[role]} navigation`}>
            {navItems.map((item) => (
              <button
                className={`nav-link ${selectedTab === item.id ? "active" : ""}`}
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={selectedTab === item.id ? "page" : undefined}
              >
                {item.label}
              </button>
            ))}
          </nav>
          <div className="topbar-actions">
            <div className="demo-chip"><span className="live-dot" />Demo data</div>
            <label className="role-picker-label" htmlFor="demo-role">View as</label>
            <select
              id="demo-role"
              className="role-picker"
              value={role}
              onChange={(event) => setRole(event.target.value)}
              aria-label="Switch demo role"
            >
              <option value="farmer">Farmer</option>
              <option value="agrovet">Agrovet</option>
              <option value="admin">Admin</option>
            </select>
            <button className="reset-button" type="button" onClick={onReset} title="Reset all demo changes">
              <RotateCcw size={15} aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </header>

      <div className="demo-notice" role="note">
        <BadgeCheck size={15} aria-hidden="true" />
        <span>Sample listings only — call the shop to confirm stock and price before travelling.</span>
      </div>

      <main className="main-content" id="main-content">{children}</main>

      <nav className="mobile-nav" aria-label={`${roleNames[role]} navigation`}>
        {navItems.map((item, index) => (
          <button
            key={item.id}
            type="button"
            className={`mobile-nav-item ${selectedTab === item.id ? "active" : ""}`}
            onClick={() => setActiveTab(item.id)}
            aria-current={selectedTab === item.id ? "page" : undefined}
          >
            <span className="mobile-nav-icon" aria-hidden="true">{["01", "02", "03", "04"][index]}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
      <footer className="site-footer">
        <span>MALI <span className="footer-dot">·</span> Made for a better trip to the agrovet</span>
        <span>Demo only — no real orders or accounts</span>
      </footer>
    </div>
  )
}
