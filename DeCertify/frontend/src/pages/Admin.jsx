import { useState } from "react";
import { writeContract, readContract, explainError } from "../lib/chain.js";

export default function Admin() {
  const [wallet, setWallet] = useState("");
  const [name, setName] = useState("");
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);

  async function run(action) {
    setBusy(true);
    setStatus(null);
    try {
      const { contract } = await writeContract();
      const tx = action === "add" ? await contract.addInstitution(wallet, name) : await contract.removeInstitution(wallet);
      setStatus({ type: "info", text: `Transaction sent: ${tx.hash}` });
      await tx.wait();
      setStatus({ type: "success", text: action === "add" ? `${name} can now issue certificates.` : "Institution removed." });
    } catch (e) {
      setStatus({ type: "danger", text: explainError(e) });
    } finally {
      setBusy(false);
    }
  }

  async function check() {
    setStatus(null);
    try {
      const inst = await readContract().institutions(wallet);
      setStatus({
        type: inst.active ? "success" : "secondary",
        text: inst.active ? `Registered: ${inst.name}` : "This wallet is not an active institution.",
      });
    } catch (e) {
      setStatus({ type: "danger", text: explainError(e) });
    }
  }

  return (
    <div className="card shadow-sm">
      <div className="card-body">
        <h5 className="card-title">Manage institutions</h5>
        <p className="text-muted small">Only the admin wallet (the one that deployed the contract) can add or remove institutions.</p>
        <div className="mb-3">
          <label className="form-label">Institution wallet address</label>
          <input className="form-control font-monospace" value={wallet} onChange={(e) => setWallet(e.target.value.trim())} placeholder="0x..." />
        </div>
        <div className="mb-3">
          <label className="form-label">Institution name</label>
          <input className="form-control" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. La Trobe University" />
        </div>
        <div className="d-flex gap-2">
          <button className="btn btn-primary" disabled={busy || !wallet || !name} onClick={() => run("add")}>Add institution</button>
          <button className="btn btn-outline-danger" disabled={busy || !wallet} onClick={() => run("remove")}>Remove</button>
          <button className="btn btn-outline-secondary" disabled={!wallet} onClick={check}>Check status</button>
        </div>
        {status && <div className={`alert alert-${status.type} mt-3 mb-0 text-break`}>{status.text}</div>}
      </div>
    </div>
  );
}
