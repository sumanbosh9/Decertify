// Deploys DeCertify and writes its address and ABI into the front end.
const fs = require("fs");
const path = require("path");
const { ethers, network, artifacts } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  const contract = await ethers.deployContract("DeCertify");
  await contract.waitForDeployment();
  const address = await contract.getAddress();
  console.log(`DeCertify deployed to ${address} on ${network.name} (admin: ${deployer.address})`);

  // On a local chain, register the deployer as a demo institution so you can try issuing at once.
  if (network.name === "localhost" || network.name === "hardhat") {
    await (await contract.addInstitution(deployer.address, "Demo University")).wait();
    console.log("Registered the admin account as 'Demo University' for local testing.");
  }

  const { abi } = await artifacts.readArtifact("DeCertify");
  const out = path.join(__dirname, "..", "frontend", "src", "contract.json");
  fs.writeFileSync(out, JSON.stringify({ address, network: network.name, abi }, null, 2));
  console.log(`Wrote ${out}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
