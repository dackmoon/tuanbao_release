// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const appId = wxContext.APPID
  const unionid = wxContext.UNIONID

  try {
    // 从事件参数中获取所需数据
    const { momentId } = event

    // 验证参数
    if (!momentId) {
      return {
        success: false,
        error: '缺少必要参数：momentId'
      }
    }

    // 检查用户是否已点赞此动态
    const existingLike = await db.collection('likes').where({
      momentId: momentId,
      userId: openid
    }).get()

    if (existingLike.data.length > 0) {
      // 如果已点赞，则返回提示
      return {
        success: false,
        error: '已点赞过此动态',
        data: {
          liked: true
        }
      }
    }

    // 获取动态信息
    const momentResult = await db.collection('moments').doc(momentId).get()
    if (!momentResult.data || momentResult.data.length === 0) {
      return {
        success: false,
        error: '动态不存在'
      }
    }

    const moment = momentResult.data

    // 获取用户信息
    const userResult = await db.collection('users').where({
      _openid: openid
    }).get()

    const userInfo = userResult.data && userResult.data.length > 0
      ? {
          nickName: userResult.data[0].nickName || '未知用户',
          avatarUrl: userResult.data[0].avatarUrl || ''
        }
      : {
          nickName: '未知用户',
          avatarUrl: ''
        }

    // 构建点赞数据
    const likeData = {
      momentId: momentId,
      userId: openid,
      userInfo: userInfo,
      createTime: new Date(),
      updateTime: new Date()
    }

    // 插入点赞记录
    const result = await db.collection('likes').add({
      data: likeData
    })

    // 返回成功结果
    return {
      success: true,
      data: {
        likeId: result._id,
        momentId: momentId,
        userId: openid,
        liked: true
      }
    }
  } catch (error) {
    console.error('添加点赞失败:', error)
    return {
      success: false,
      error: error.message
    }
  }
}