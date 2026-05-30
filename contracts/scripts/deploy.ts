import { ethers } from "hardhat";
import fs from "fs";
import path from "path";

async function main() {
  const SupplyChainFinance = await ethers.getContractFactory("SupplyChainFinance");
  const supplyChainFinance = await SupplyChainFinance.deploy();

  await supplyChainFinance.waitForDeployment();

  const address = await supplyChainFinance.getAddress();
  console.log(`SupplyChainFinance deployed to: ${address}`);

  const artifactsDir = path.join(__dirname, "../artifacts");
  const outputDir = path.join(__dirname, "../deployed");
  
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const artifact = JSON.parse(
    fs.readFileSync(
      path.join(artifactsDir, "contracts/SupplyChainFinance.sol/SupplyChainFinance.json"),
      "utf8"
    )
  );

  const deployment = {
    address,
    abi: artifact.abi,
    network: (await ethers.provider.getNetwork()).name,
    deployedAt: new Date().toISOString()
  };

  fs.writeFileSync(
    path.join(outputDir, "SupplyChainFinance.json"),
    JSON.stringify(deployment, null, 2)
  );

  console.log("Deployment info saved to deployed/SupplyChainFinance.json");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
