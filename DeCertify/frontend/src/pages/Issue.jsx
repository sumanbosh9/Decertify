import { useState } from "react";
import { keccak256, toUtf8Bytes } from "ethers";
import { QRCodeCanvas } from "qrcode.react";
import { writeContract, explainError } from "../lib/chain.js";
import { sha256Hex, encryptFile } from "../lib/crypto.js";
import { uploadToIpfs } from "../lib/ipfs.js";

export default function Issue() {
  const [file, setFile] = useState(null);
  const [studentId, setStudentId] = useState("");
  const [step, setStep] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [revokeId, setRevokeId] = useState("");
  const [revokeMsg, setRevokeMsg] = useState(null);

  async function issue() {
    setError("");
    setResult(null);
    try {
      const { contract } = await writeContract();
      const buffer = await file.arrayBuffer();

      setStep("Hashing the certificate…");
      const t0 = performance.now();
      const documentHash = await sha256Hex(buffer);
      const hashMs = performance.now() - t0;

      setStep("Encrypting in your browser…");
      const { encrypted, keyB64 } = await encryptFile(buffer);

      setStep("Uploading the encrypted file to IPFS…");
      const cid = await uploadToIpfs(encrypted, file.name + ".enc");

      setStep("Waiting for MetaMask confirmation…");
      const studentRef = keccak256(toUtf8Bytes(studentId.trim()));
      const tx = await contract.issueCertificate(documentHash, cid, studentRef);

      setStep("Recording on the blockchain…");
      const receipt = await tx.wait();
      const event = receipt.logs.map((l) => { try { return contract.interface.parseLog(l); } catch { return null; } })
        .find((e) => e?.name === "CertificateIssued");
      const certId = event.args.certId;

      // The key goes in the URL fragment (#), which browsers never send to any server.
      const link = `${window.location.origin}${window.location.pathname}?verify=${certId}#key=${keyB64}`;
      setResult({ certId, cid, documentHash, link, hashMs, txHash: tx.hash });
    } catch (e) {
      setError(explainError(e));
    } finally {
      setStep("");
    }
  }

  async function revoke() {
    setRevokeMsg(null);
    try {
      const { contract } = await writeContract();
      await (await contract.revokeCertificate(revokeId.trim())).wait();
      setRevokeMsg({ type: "success", text: "Certificate revoked. It will now fail verification." });
    } catch (e) {
      setRevokeMsg({ type: "danger", text: explainError(e) });
    }
  }

  function downloadQr() {
    const canvas = document.getElementById("cert-qr");
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = "certificate-qr.png";
    a.click();
  }

  return (
    <>
      <div className="card shadow-sm mb-4">
        <div className="card-body">
          <h5 className="card-title">Issue a certificate</h5>
          <p className="text-muted small">
            Connect the institution's MetaMask wallet. The file is hashed and encrypted in the browser; only the hash
            and the IPFS reference are written to the blockchain.
          </p>
          <div className="mb-3">
            <label className="form-label">Certificate file (PDF or image)</label>
            <input type="file" className="form-control" accept=".pdf,image/*" onChange={(e) => setFile(e.target.files[0] || null)} />
          </div>
          <div className="mb-3">
            <label className="form-label">Student ID</label>
            <input className="form-control" value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="Stored only as a hash" />
          </div>
          <button className="btn btn-primary" disabled={!file || !studentId || !!step} onClick={issue}>
            {step ? <><span className="spinner-border spinner-border-sm me-2" />{step}</> : "Issue certificate"}
          </button>
          {error && <div className="alert alert-danger mt-3 mb-0 text-break">{error}</div>}
        </div>
      </div>

      {result && (
        <div className="card shadow-sm mb-4 border-success">
          <div className="card-body">
            <h5 className="card-title text-success">Certificate issued</h5>
            <div className="row g-4">
              <div className="col-md-auto text-center">
                <QRCodeCanvas id="cert-qr" value={result.link} size={180} includeMargin />
                <div><button className="btn btn-sm btn-outline-secondary mt-2" onClick={downloadQr}>Download QR</button></div>
              </div>
              <div className="col small text-break">
                <p className="mb-1"><strong>Certificate ID:</strong> <code>{result.certId}</code></p>
                <p className="mb-1"><strong>IPFS CID:</strong> <code>{result.cid}</code></p>
                <p className="mb-1"><strong>SHA-256:</strong> <code>{result.documentHash}</code></p>
                <p className="mb-1"><strong>Transaction:</strong> <code>{result.txHash}</code></p>
                <p className="mb-2"><strong>Hashing time:</strong> {result.hashMs.toFixed(2)} ms</p>
                <label className="form-label fw-semibold">Verification link (give this to the student)</label>
                <input className="form-control form-control-sm font-monospace" readOnly value={result.link} onFocus={(e) => e.target.select()} />
                <p className="text-muted mt-2 mb-0">
                  The link contains the decryption key. Anyone with it can open the certificate, so share it only with the student.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="card shadow-sm">
        <div className="card-body">
          <h5 className="card-title">Revoke a certificate</h5>
          <div className="input-group">
            <input className="form-control font-monospace" value={revokeId} onChange={(e) => setRevokeId(e.target.value)} placeholder="Certificate ID (0x…)" />
            <button className="btn btn-outline-danger" disabled={!revokeId} onClick={revoke}>Revoke</button>
          </div>
          {revokeMsg && <div className={`alert alert-${revokeMsg.type} mt-3 mb-0`}>{revokeMsg.text}</div>}
        </div>
      </div>
    </>
  );
}
