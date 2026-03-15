const CloudBase = require("@cloudbase/manager-node");
require("dotenv").config();

const secretId = process.env.TENCENTCLOUD_SECRETID;
const secretKey = process.env.TENCENTCLOUD_SECRETKEY;
const envId = process.env.TCB_ENV_ID;

if (!secretId || !secretKey) {
  console.error("缺少必要环境变量，请配置 TENCENTCLOUD_SECRETID 和 TENCENTCLOUD_SECRETKEY");
  process.exit(1);
}

async function main() {
  const app = CloudBase.init({
    secretId,
    secretKey,
    envId,
  });

  const result = await app.env.listEnvs();
  const envList = result.EnvList || [];

  console.log(`当前密钥可见环境数: ${envList.length}`);
  for (const env of envList) {
    console.log(
      JSON.stringify(
        {
          EnvId: env.EnvId,
          Alias: env.Alias,
          Status: env.Status,
          Region: env.Region,
        },
        null,
        2,
      ),
    );
  }
}

main().catch((error) => {
  console.error("列出环境失败:", error);
  process.exit(1);
});
