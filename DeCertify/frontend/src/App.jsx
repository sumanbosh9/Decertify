import { useState } from "react";
import { isDeployed } from "./lib/chain.js";
import Verify from "./pages/Verify.jsx";
import Issue from "./pages/Issue.jsx";
import Admin from "./pages/Admin.jsx";

const TABS = [
  ["verify", "Verify a certificate"],
  ["issue", "Issue (institution)"],
  ["admin", "Admin"],
];

export default function App() {
  const linkedId = new URLSearchParams(window.location.search).get("verify");
  const [tab, setTab] = useState("verify");

  return (
    <>
      <nav className="navbar navbar-dark bg-dark mb-4">
        <div className="container">
          <span className="navbar-brand fw-semibold">De-Certify</span>
          <span className="navbar-text small">Blockchain certificate verification</span>
        </div>
      </nav>
      <main className="container" style={{ maxWidth: 860 }}>
        {!isDeployed && (
          <div className="alert alert-warning">
            The contract is not deployed yet. Run <code>npm run deploy:local</code> in the project folder (see README).
          </div>
        )}
        <ul className="nav nav-tabs mb-4">
          {TABS.map(([key, label]) => (
            <li className="nav-item" key={key}>
              <button className={`nav-link ${tab === key ? "active" : ""}`} onClick={() => setTab(key)}>
                {label}
              </button>
            </li>
          ))}
        </ul>
        {tab === "verify" && <Verify linkedId={linkedId} />}
        {tab === "issue" && <Issue />}
        {tab === "admin" && <Admin />}
      </main>
    </>
  );
}
