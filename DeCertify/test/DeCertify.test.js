const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("DeCertify", function () {
  let contract, admin, uni, employer, stranger;
  const docHash = ethers.sha256(ethers.toUtf8Bytes("certificate-file-bytes"));
  const studentRef = ethers.keccak256(ethers.toUtf8Bytes("STU-12345"));
  const cid = "bafybeigdyrztexamplecid";

  async function issue() {
    const tx = await contract.connect(uni).issueCertificate(docHash, cid, studentRef);
    const receipt = await tx.wait();
    const ev = receipt.logs.map((l) => contract.interface.parseLog(l)).find((e) => e?.name === "CertificateIssued");
    return ev.args.certId;
  }

  beforeEach(async () => {
    [admin, uni, employer, stranger] = await ethers.getSigners();
    contract = await ethers.deployContract("DeCertify");
    await contract.addInstitution(uni.address, "La Trobe University");
  });

  it("only the admin can add institutions", async () => {
    await expect(contract.connect(stranger).addInstitution(stranger.address, "Fake Uni"))
      .to.be.revertedWithCustomError(contract, "NotAdmin");
  });

  it("only active institutions can issue", async () => {
    await expect(contract.connect(stranger).issueCertificate(docHash, cid, studentRef))
      .to.be.revertedWithCustomError(contract, "NotActiveInstitution");
  });

  it("issues and verifies a certificate", async () => {
    const certId = await issue();
    expect(await contract.connect(employer).verify(certId, docHash)).to.equal(true);
    const c = await contract.getCertificate(certId);
    expect(c.ipfsCid).to.equal(cid);
    expect(c.issuerName).to.equal("La Trobe University");
    const [valid, foundId] = await contract.verifyByDocument(docHash);
    expect(valid).to.equal(true);
    expect(foundId).to.equal(certId);
  });

  it("rejects a tampered file", async () => {
    const certId = await issue();
    const tampered = ethers.sha256(ethers.toUtf8Bytes("edited-certificate"));
    expect(await contract.verify(certId, tampered)).to.equal(false);
  });

  it("blocks issuing the same document twice", async () => {
    await issue();
    await expect(contract.connect(uni).issueCertificate(docHash, cid, studentRef))
      .to.be.revertedWithCustomError(contract, "AlreadyIssued");
  });

  it("only the issuer can revoke, and revoked certificates fail verification", async () => {
    const certId = await issue();
    await expect(contract.connect(stranger).revokeCertificate(certId))
      .to.be.revertedWithCustomError(contract, "NotIssuer");
    await contract.connect(uni).revokeCertificate(certId);
    expect(await contract.verify(certId, docHash)).to.equal(false);
  });

  it("a removed institution can no longer issue", async () => {
    await contract.removeInstitution(uni.address);
    await expect(contract.connect(uni).issueCertificate(docHash, cid, studentRef))
      .to.be.revertedWithCustomError(contract, "NotActiveInstitution");
  });
});
