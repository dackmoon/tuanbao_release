# AI 对话配置说明

首页 AI 对话依赖云函数 `cloudfunctions/chatWithAI`。

## 当前配置

- 服务商：硅基流动 SiliconFlow（2026-09 由通义千问 DashScope 迁移而来）
- 接口地址：`https://api.siliconflow.cn/v1/chat/completions`（OpenAI 兼容格式）
- 模型：`deepseek-ai/DeepSeek-V4-Flash`
- 读取位置：`cloudfunctions/chatWithAI/index.js`
- 环境变量名：`SILICONFLOW_API_KEY`

也就是说，如果你要更换 AI Key，不需要改代码里的字符串，只需要更新云函数运行环境中的 `SILICONFLOW_API_KEY`。

如果要更换模型，只需要改 `cloudfunctions/chatWithAI/index.js` 顶部的 `AI_MODEL` 常量，可选模型见硅基流动模型广场：https://cloud.siliconflow.cn/models

> 历史方案（通义千问 / DashScope / qwen-max）的原始设计见 [design/ai-chat.md](design/ai-chat.md)。

## 在哪里配置

推荐在微信开发者工具或云开发控制台里为 `chatWithAI` 云函数配置环境变量，不要把真实 Key 写进仓库文件。

可用方式：

1. **微信开发者工具**
   - 打开项目
   - 进入云开发
   - 找到云函数 `chatWithAI`
   - 打开云函数配置
   - 添加环境变量 `SILICONFLOW_API_KEY`
   - 填入你的真实 API Key
   - 重新上传并部署该云函数

2. **云开发控制台**
   - 进入对应云环境
   - 找到云函数 `chatWithAI`
   - 打开函数配置或环境变量配置
   - 新增 `SILICONFLOW_API_KEY`
   - 保存后重新部署或发布

> 注意：只添加环境变量不重新部署，线上跑的还是旧代码。

域名说明：请求从云函数发出，不走小程序的 request 合法域名白名单，因此**不需要**在微信后台配置 `api.siliconflow.cn`。

## 不建议的做法

- 不要把真实 Key 直接写到 `cloudfunctions/chatWithAI/index.js`
- 不要把真实 Key 提交到 GitHub
- 不要把真实 Key 放进仓库里的 `config.json`、`README.md` 或 `.env.example`

## 排错

云函数的 `catch` 分支会把硅基流动返回的 HTTP 状态码和错误响应体完整打进云函数日志（含 `model` 字段），Key 失效、模型名错误、余额不足等问题都能在日志里直接看到原因。
