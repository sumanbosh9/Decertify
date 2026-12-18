require("@nomicfoundation/hardhat-toolbox");

// For a public testnet, set SEPOLIA_RPC_URL and PRIVATE_KEY in your environment.
// Ropsten (used in 2020) was shut down in 2022; Sepolia is its replacement.
const { SEPOLIA_RPC_URL, PRIVATE_KEY } = process.env;

module.exports = {
  solidity: {
    version: "0.8.24",
    settings: { optimizer: { enabled: true, runs: 200 } },
  },
  networks: {
    localhost: { url: "http://127.0.0.1:8545" },
    ...(SEPOLIA_RPC_URL && PRIVATE_KEY
      ? { sepolia: { url: SEPOLIA_RPC_URL, accounts: [PRIVATE_KEY] } }
      : {}),
  },
};
