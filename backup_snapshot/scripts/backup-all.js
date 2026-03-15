const { spawn } = require("child_process");
const path = require("path");

function runNodeScript(scriptName) {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(__dirname, scriptName);
    const child = spawn(process.execPath, [scriptPath], {
      stdio: "inherit",
      env: process.env,
    });

    child.on("error", (error) => {
      reject(error);
    });

    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`${scriptName} 执行失败，退出码: ${code}`));
    });
  });
}

async function main() {
  console.log("开始执行完整快照备份");
  await runNodeScript("export-collections.js");
  await runNodeScript("download-media.js");
  await runNodeScript("compress-snapshot.js");
  console.log("完整快照备份完成");
}

main().catch((error) => {
  console.error("完整备份执行失败:", error.message);
  process.exit(1);
});
