const PINATA_JWT = import.meta.env.VITE_PINATA_JWT;
const IPFS_API = import.meta.env.VITE_IPFS_API || "http://127.0.0.1:5001";
export const GATEWAY = import.meta.env.VITE_IPFS_GATEWAY || "http://127.0.0.1:8080/ipfs/";

/** Uploads bytes to IPFS and returns the CID. Uses Pinata if a JWT is set, else a local node. */
export async function uploadToIpfs(bytes, name) {
  const form = new FormData();
  form.append("file", new Blob([bytes]), name);

  if (PINATA_JWT) {
    const res = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
      method: "POST",
      headers: { Authorization: `Bearer ${PINATA_JWT}` },
      body: form,
    });
    if (!res.ok) throw new Error(`Pinata upload failed (${res.status})`);
    return (await res.json()).IpfsHash;
  }

  const res = await fetch(`${IPFS_API}/api/v0/add?pin=true&cid-version=1`, { method: "POST", body: form });
  if (!res.ok) throw new Error(`Local IPFS upload failed (${res.status}). Is IPFS Desktop running?`);
  return (await res.json()).Hash;
}

export async function downloadFromIpfs(cid) {
  const res = await fetch(GATEWAY + cid);
  if (!res.ok) throw new Error(`Could not download ${cid} from IPFS (${res.status})`);
  return res.arrayBuffer();
}
