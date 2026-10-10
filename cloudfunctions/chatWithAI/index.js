// 云函数入口文件
const cloud = require('wx-server-sdk')
const axios = require('axios')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

// 设置axios超时时间
const axiosInstance = axios.create({
  timeout: 28000, // 小于云函数30秒上限，预留收尾时间
  timeoutErrorMessage: '请求超时，请稍后再试'
});

// ===== AI 服务配置（硅基流动 SiliconFlow）=====
// 控制台：https://cloud.siliconflow.cn
// 接口为 OpenAI 兼容格式，更换模型只需要改下面的 AI_MODEL
const AI_API_URL = 'https://api.siliconflow.cn/v1/chat/completions'
// 可选模型见模型广场：https://cloud.siliconflow.cn/models
const AI_MODEL = 'deepseek-ai/DeepSeek-V4-Flash'

const apiKey = process.env.SILICONFLOW_API_KEY

// 云函数入口函数
exports.main = async (event, context) => {
  const { message, sessionId } = event
  const wxContext = cloud.getWXContext()

  if (!apiKey) {
    console.error('未配置 SILICONFLOW_API_KEY')
    return {
      success: false,
      response: 'AI 服务暂未配置，请联系管理员处理。',
      error: 'SILICONFLOW_API_KEY is missing',
      sessionId: sessionId || Date.now().toString()
    }
  }


  try {
    // 调用硅基流动 API（降低token数量以加快响应）
    const response = await axiosInstance({
      method: 'post',
      url: AI_API_URL,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      data: {
        model: AI_MODEL,
        messages: [
          { role: 'system', content: '你是团宝儿的AI助手。回答简短友好。' },
          { role: 'user', content: message }
        ],
        temperature: 1,
        max_tokens: 1000 // 降低token数量以减少处理时间
      }
    });

    // 返回AI的回复
    return {
      success: true,
      response: response.data.choices[0].message.content,
      sessionId: sessionId || Date.now().toString()
    }
  } catch (error) {
    // 打印硅基流动返回的真实错误，便于排查 Key 失效、模型名错误、余额不足等问题
    const status = error.response && error.response.status
    const detail = error.response && error.response.data
    console.error('调用AI接口失败:', {
      message: error.message,
      status,
      detail,
      model: AI_MODEL
    });

    // 返回友好的错误信息
    return {
      success: false,
      response: "非常抱歉，我现在有点忙，请稍后再试～",
      error: error.message,
      status,
      sessionId: sessionId || Date.now().toString()
    }
  }
} 