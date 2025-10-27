import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  const baseUri = "https://example.com/metadata/";

  const deployed = await deploy("SecTrans", {
    from: deployer,
    args: [baseUri],
    log: true,
  });

  console.log(`SecTrans contract: `, deployed.address);
};
export default func;
func.id = "deploy_secTrans"; // id required to prevent reexecution
func.tags = ["SecTrans"];

