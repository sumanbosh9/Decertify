// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title De-Certify: blockchain-based academic certificate issuing and verification
/// @notice Only hashes and IPFS references go on-chain. The certificate file itself is
///         encrypted in the browser and stored on IPFS, so no personal data is public.
contract DeCertify {
    struct Institution {
        string name;
        bool active;
    }

    struct Certificate {
        bytes32 documentHash;   // SHA-256 of the original (unencrypted) certificate file
        string ipfsCid;         // IPFS content ID of the encrypted file
        address issuer;         // institution wallet that issued it
        bytes32 studentRef;     // hash of the student ID (keeps the real ID off-chain)
        uint64 issuedAt;
        bool revoked;
        bool exists;
    }

    address public admin;
    mapping(address => Institution) public institutions;
    mapping(bytes32 => Certificate) private certificates;     // certId => certificate
    mapping(bytes32 => bytes32) public certIdByDocumentHash;  // documentHash => certId

    event InstitutionAdded(address indexed wallet, string name);
    event InstitutionRemoved(address indexed wallet);
    event CertificateIssued(bytes32 indexed certId, address indexed issuer, bytes32 documentHash, string ipfsCid);
    event CertificateRevoked(bytes32 indexed certId, address indexed issuer);

    error NotAdmin();
    error NotActiveInstitution();
    error AlreadyIssued();
    error UnknownCertificate();
    error NotIssuer();
    error AlreadyRevoked();
    error EmptyValue();

    modifier onlyAdmin() {
        if (msg.sender != admin) revert NotAdmin();
        _;
    }

    modifier onlyInstitution() {
        if (!institutions[msg.sender].active) revert NotActiveInstitution();
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    // ---------- Admin ----------

    function addInstitution(address wallet, string calldata name) external onlyAdmin {
        if (wallet == address(0) || bytes(name).length == 0) revert EmptyValue();
        institutions[wallet] = Institution(name, true);
        emit InstitutionAdded(wallet, name);
    }

    function removeInstitution(address wallet) external onlyAdmin {
        institutions[wallet].active = false;
        emit InstitutionRemoved(wallet);
    }

    function transferAdmin(address newAdmin) external onlyAdmin {
        if (newAdmin == address(0)) revert EmptyValue();
        admin = newAdmin;
    }

    // ---------- Institution ----------

    /// @return certId a unique ID, used in the verification link and QR code
    function issueCertificate(bytes32 documentHash, string calldata ipfsCid, bytes32 studentRef)
        external
        onlyInstitution
        returns (bytes32 certId)
    {
        if (documentHash == bytes32(0) || bytes(ipfsCid).length == 0) revert EmptyValue();
        if (certIdByDocumentHash[documentHash] != bytes32(0)) revert AlreadyIssued();

        certId = keccak256(abi.encodePacked(msg.sender, documentHash, block.timestamp));
        certificates[certId] = Certificate({
            documentHash: documentHash,
            ipfsCid: ipfsCid,
            issuer: msg.sender,
            studentRef: studentRef,
            issuedAt: uint64(block.timestamp),
            revoked: false,
            exists: true
        });
        certIdByDocumentHash[documentHash] = certId;
        emit CertificateIssued(certId, msg.sender, documentHash, ipfsCid);
    }

    function revokeCertificate(bytes32 certId) external {
        Certificate storage c = certificates[certId];
        if (!c.exists) revert UnknownCertificate();
        if (c.issuer != msg.sender) revert NotIssuer();
        if (c.revoked) revert AlreadyRevoked();
        c.revoked = true;
        emit CertificateRevoked(certId, msg.sender);
    }

    // ---------- Anyone (employers, other universities) ----------

    function getCertificate(bytes32 certId)
        external
        view
        returns (
            bytes32 documentHash,
            string memory ipfsCid,
            address issuer,
            string memory issuerName,
            bytes32 studentRef,
            uint64 issuedAt,
            bool revoked
        )
    {
        Certificate storage c = certificates[certId];
        if (!c.exists) revert UnknownCertificate();
        return (c.documentHash, c.ipfsCid, c.issuer, institutions[c.issuer].name, c.studentRef, c.issuedAt, c.revoked);
    }

    /// @notice Valid = exists, not revoked, and the file hash matches what was issued.
    function verify(bytes32 certId, bytes32 documentHash) external view returns (bool) {
        Certificate storage c = certificates[certId];
        return c.exists && !c.revoked && c.documentHash == documentHash;
    }

    /// @notice Look up a certificate from the file alone (upload-to-verify).
    function verifyByDocument(bytes32 documentHash) external view returns (bool valid, bytes32 certId) {
        certId = certIdByDocumentHash[documentHash];
        Certificate storage c = certificates[certId];
        valid = c.exists && !c.revoked;
    }
}
