/**
 * 微信云开发云存储配置（立体绘本高清 WebP 美术资源）
 *
 * 上传方法：
 * 1. 打开微信开发者工具 → 顶部「云开发」→「存储」
 * 2. 在根目录新建文件夹 popup-book，再在其中新建 art（路径为 popup-book/art/）
 * 3. 将本地 tools/popup-book/dist-cloud-art/ 下的所有子文件夹上传至 popup-book/art/
 * 4. 确认下方 CLOUD_FILE_ID_PREFIX 与云存储中任一文件的 fileID 前缀一致即可
 */

const CLOUD_ENV_ID = 'cloud1-0gpdzlered1eb63e';

// 默认按当前小程序云环境规则拼接；如你的云存储 bucket 后缀不同，仅需修改此行
const CLOUD_FILE_ID_PREFIX = 'cloud://cloud1-0gpdzlered1eb63e.636c-cloud1-0gpdzlered1eb63e-1347862742/popup-book/art';

module.exports = {
  CLOUD_ENV_ID,
  CLOUD_FILE_ID_PREFIX
};
