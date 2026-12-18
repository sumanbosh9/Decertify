import { BrowserProvider, Contract, JsonRpcProvider } from "ethers";
import deployment from "../contract.json";

const RPC_URL = import.meta.env.VITE_RPC_URL || "http://127.0.0.1:8545";

export const isDeployed = Boolean(deployment.address);

/** Read-only contract: verifiers (employers) need no wallet. */
export function readContract() {
  return new Contract(deployment.address, deployment.abi, new JsonRpcProvider(RPC_URL));
}

/** Contract connected to MetaMask, for the admin and institutions. */
export async function writeContract() {
  if (!window.ethereum) throw new Error("MetaMask is not installed.");
  const provider = new BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);
  const signer = await provider.getSigner();
  return { contract: new Contract(deployment.address, deployment.abi, signer), account: await signer.getAddress() };
}

export function explainError(e) {
  const name = e?.revert?.name || e?.info?.error?.data?.message || "";
  const messages = {
    NotAdmin: "Only the admin wallet can do this.",
    NotActiveInstitution: "This wallet is not a registered institution.",
    AlreadyIssued: "This exact certificate file has already been issued.",
    UnknownCertificate: "No certificate exists with that ID.",
    NotIssuer: "Only the institution that issued this certificate can revoke it.",
    AlreadyRevoked: "This certificate is already revoked.",
    EmptyValue: "A required value is missing.",
  };
  return messages[name] || e?.shortMessage || e?.message || String(e);
}
