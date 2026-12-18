import { useEffect, useState } from "react";
import { readContract, explainError } from "../lib/chain.js";
import { sha256Hex, decryptFile } from "../lib/crypto.js";
import { downloadFromIpfs } from "../lib/ipfs.js";

function Result({ r }) {
  if (!r) return null;
  const ok = r.valid;
  return (
    <div className={`alert ${ok ? "alert-success" : "alert-danger"} mt-3 mb-0 text-break`}>
      <h5 className="alert-heading">{ok ? "✔ Valid certificate" : "✖ Not valid"}</h5>
      <p className="mb-1">{r.reason}</p>
      {r.issuerName && <p className="mb-1"><strong>Issued by:</strong> {r.issuerName} <code className="small">{r.issuer}</code></p>}
      {r.issuedAt && <p className="mb-1"><strong>Issued on:</strong> {r.issuedAt}</p>}
      {r.fileUrl && <a className="btn btn-sm btn-success mt-2" href={r.fileUrl} target="_blank" rel="noreferrer">Open certificate</a>}
    </div>
  );
}

export default function Verify({ linkedId }) {
  const [certId, setCertId] = useState(linkedId || "");
  const [key, setKey] = useState(new URLSearchParams(window.location.hash.slice(1)).get("key") || "");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [fileResult, setFileResult] = useState(null);

  async function verifyById(id = certId, k = key) {
    setBusy(true);
    setResult(null);
    try {
      const c = await readContract().getCertificate(id.trim());
      const info = {
        issuer: c.issuer,
        issuerName: c.issuerName || "(institution no longer registered)",
        issuedAt: new Date(Number(c.issuedAt) * 1000).toLocaleDateString(),
      };
      if (c.revoked) return setResult({ ...info, valid: false, reason: "This certificate was revoked by the issuing institution." });
      if (!k) return setResult({ ...info, valid: true, reason: "The certificate exists on the blockchain and is not revoked. Add the key from the verification link to open and check the file itself." });

      const plain = await decryptFile(await downloadFromIpfs(c.ipfsCid), k);
      const hash = await sha256Hex(plain);
      const matches = hash === c.documentHash;
      const fileUrl = URL.createObjectURL(new Blob([plain], { type: "application/pdf" }));
      setResult({
        ...info,
        valid: matches,
        fileUrl,
        reason: matches
          ? "The file from IPFS decrypts correctly and its hash matches the blockchain record."
          : "The file's hash does not match the blockchain record. It may have been altered.",
      });
    } catch (e) {
      const msg = e?.name === "OperationError" ? "The key is wrong, so the file could not be decrypted." : explainError(e);
      setResult({ valid: false, reason: msg });
    } finally {
      setBusy(false);
    }
  }

  async function verifyFile(file) {
    setFileResult(null);
    if (!file) return;
    try {
      const hash = await sha256Hex(await file.arrayBuffer());
      const contract = readContract();
      const [valid, id] = await contract.verifyByDocument(hash);
      if (!valid) return setFileResult({ valid: false, reason: "No valid certificate matches this file. It may be altered, revoked or never issued." });
      const c = await contract.getCertificate(id);
      setFileResult({
        valid: true,
        issuer: c.issuer,
        issuerName: c.issuerName,
        issuedAt: new Date(Number(c.issuedAt) * 1000).toLocaleDateString(),
        reason: `This exact file was issued on the blockchain (certificate ID ${id}).`,
      });
    } catch (e) {
      setFileResult({ valid: false, reason: explainError(e) });
    }
  }

  useEffect(() => {
    if (linkedId) verifyById(linkedId, key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <div className="card shadow-sm mb-4">
        <div className="card-body">
          <h5 className="card-title">Verify by link or certificate ID</h5>
          <p className="text-muted small">Scanning the QR code opens this page automatically. No wallet is needed.</p>
          <div className="mb-3">
            <label className="form-label">Certificate ID</label>
            <input className="form-control font-monospace" value={certId} onChange={(e) => setCertId(e.target.value)} placeholder="0x…" />
          </div>
          <div className="mb-3">
            <label className="form-label">Decryption key (optional)</label>
            <input className="form-control font-monospace" value={key} onChange={(e) => setKey(e.target.value.trim())} placeholder="From the verification link" />
          </div>
          <button className="btn btn-primary" disabled={!certId || busy} onClick={() => verifyById()}>
            {busy ? "Checking…" : "Verify"}
          </button>
          <Result r={result} />
        </div>
      </div>

      <div className="card shadow-sm">
        <div className="card-body">
          <h5 className="card-title">Verify by uploading the file</h5>
          <p className="text-muted small">The file is hashed in your browser and never uploaded. Even a one-byte change gives a different hash.</p>
          <input type="file" className="form-control" accept=".pdf,image/*" onChange={(e) => verifyFile(e.target.files[0])} />
          <Result r={fileResult} />
        </div>
      </div>
    </>
  );
}
