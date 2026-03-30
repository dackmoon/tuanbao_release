// 云函数入口文件
const cloud = require('wx-server-sdk')
const axios = require('axios')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

// 设置axios超时时间
const axiosInstance = axios.create({
  timeout: 28000, // 小于云函数30秒上限，预留收尾时间
  timeoutErrorMessage: '请求超时，请稍后再试'
});

const apiKey = process.env.DASHSCOPE_API_KEY

// 云函数入口函数
exports.main = async (event, context) => {
  const { message, sessionId } = event
  const wxContext = cloud.getWXContext()

  if (!apiKey) {
    console.error('未配置 DASHSCOPE_API_KEY')
    return {
      success: false,
      response: 'AI 服务暂未配置，请联系管理员处理。',
      error: 'DASHSCOPE_API_KEY is missing',
      sessionId: sessionId || Date.now().toString()
    }
  }


  try {
    // 调用通义千问API（降低token数量以加快响应）
    const response = await axiosInstance({
      method: 'post',
      url: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      data: {
        model: 'qwen-max',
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
    console.error('调用AI接口失败:', error);
    
    // 返回友好的错误信息
    return {
      success: false,
      response: "非常抱歉，我现在有点忙，请稍后再试～",
      error: error.message,
      sessionId: sessionId || Date.now().toString()
    }
  }
} 