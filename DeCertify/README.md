# De-Certify (rebuilt version, 2026)

A blockchain-based system for issuing and verifying academic certificates.

**Note:** this is a 2026 rebuild of the original De-Certify project, which was developed in 2020 for the
Industry Development Project at La Trobe University. The original source code was lost. This version follows
the same design as described in the manuscript "Blockchain Applications in Education Sector": an Ethereum
smart contract, encrypted certificate storage on IPFS, a React and Bootstrap front end, and QR code verification.
The original was deployed on the Ropsten test network, which was shut down in 2022, so this version runs on a
local Hardhat chain or on Sepolia. The original's Firebase and AWS hosting is not included.

## How it works

1. **Admin** (the wallet that deploys the contract) registers universities as institutions.
2. **Institution** uploads a certificate file. In the browser, the file is:
   - hashed with SHA-256 (the fingerprint stored on-chain),
   - encrypted with a new AES-256-GCM key,
   - uploaded to IPFS in encrypted form.
   The hash, the IPFS CID and a hash of the student ID are written to the smart contract.
3. The student receives a **verification link and QR code**. The decryption key sits after the `#` in the link,
   so it is never sent to any server.
4. **An employer** scans the QR code or opens the link, with no wallet needed. The app reads the blockchain record,
   downloads the encrypted file from IPFS, decrypts it, and checks its hash against the on-chain hash.
   Alternatively, they can upload the PDF they were given, and the app checks whether that exact file was issued.
5. Institutions can **revoke** a certificate. After that, it fails verification.

No personal data is stored on the blockchain: only hashes and the IPFS reference to an encrypted file.

## Project structure

```
contracts/DeCertify.sol     Smart contract
test/DeCertify.test.js      7 automated tests
scripts/deploy.js           Deploys and writes the address/ABI to the front end
frontend/                   React + Vite + Bootstrap + ethers.js app
  src/lib/crypto.js         SHA-256, AES-GCM encrypt/decrypt (Web Crypto)
  src/lib/ipfs.js           Upload via Pinata or a local IPFS node
  src/lib/chain.js          Contract connections (MetaMask / read-only)
  src/pages/                Verify, Issue, Admin screens
```

## Run it on your laptop (Windows 11)

**You need:** Node.js 20 or newer (nodejs.org), the MetaMask browser extension, and for IPFS either
IPFS Desktop (docs.ipfs.tech/install/ipfs-desktop) or a free Pinata account.

Open a terminal in the project folder:

```bash
npm install
cd frontend && npm install && cd ..
npm test                 # runs the 7 contract tests
```

**Terminal 1** starts a local blockchain:
```bash
npm run node
```
It prints 20 test accounts with private keys. These are public test keys; never use them on a real network.

**Terminal 2** deploys the contract and starts the app:
```bash
npm run deploy:local
cd frontend
copy .env.example .env   (on Mac/Linux: cp .env.example .env)
npm run dev
```
Open http://localhost:5173.

**MetaMask setup:** add a network with RPC URL `http://127.0.0.1:8545` and chain ID `31337`, then import
Account #0's private key from Terminal 1. Account #0 is the admin and is already registered as "Demo University",
so you can issue straight away. To show another university, import Account #1 and register it on the Admin tab.

**IPFS with IPFS Desktop:** in IPFS Desktop, open Settings and add `http://localhost:5173` to the API's
`Access-Control-Allow-Origin` list (or run
`ipfs config --json API.HTTPHeaders.Access-Control-Allow-Origin '["http://localhost:5173"]'`), then restart it.
**With Pinata instead:** put your JWT in `frontend/.env` as `VITE_PINATA_JWT`, and set
`VITE_IPFS_GATEWAY=https://gateway.pinata.cloud/ipfs/`.

## Deploy to Sepolia (public testnet)

1. Get free Sepolia test ETH from a faucet, and an RPC URL from Infura or Alchemy.
2. Set `SEPOLIA_RPC_URL` and `PRIVATE_KEY` (a test wallet only) as environment variables.
3. Run `npm run deploy:sepolia`, then set `VITE_RPC_URL` in `frontend/.env` to the same RPC URL.

## Smart contract functions

| Function | Who | Purpose |
|---|---|---|
| `addInstitution(wallet, name)` / `removeInstitution(wallet)` | Admin | Manage who may issue |
| `issueCertificate(documentHash, ipfsCid, studentRef)` | Institution | Record a certificate; returns its ID |
| `revokeCertificate(certId)` | Issuing institution | Cancel a certificate |
| `getCertificate(certId)` | Anyone | Read the record |
| `verify(certId, documentHash)` | Anyone | True if it exists, isn't revoked and the hash matches |
| `verifyByDocument(documentHash)` | Anyone | Look up a certificate from the file alone |

The Issue screen also shows the hashing time for each file, as in the original hashing-time experiment.
