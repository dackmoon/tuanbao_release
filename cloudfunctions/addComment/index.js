// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    // 从事件参数中获取所需数据
    const { momentId, content } = event

    // 验证参数
    if (!momentId) {
      return {
        success: false,
        error: '缺少必要参数：momentId'
      }
    }

    if (!content || content.trim().length === 0) {
      return {
        success: false,
        error: '评论内容不能为空'
      }
    }

    // 内容长度验证
    if (content.trim().length > 500) {
      return {
        success: false,
        error: '评论内容不能超过500字符'
      }
    }

    // 验证动态是否存在
    const momentResult = await db.collection('moments').doc(momentId).get()
    if (!momentResult.data || momentResult.data.length === 0) {
      return {
        success: false,
        error: '动态不存在'
      }
    }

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

    // 构建评论数据
    const commentData = {
      momentId: momentId,
      userId: openid,
      userInfo: userInfo,
      content: content.trim(),
      createTime: new Date(),
      updateTime: new Date()
    }

    // 插入评论记录
    const result = await db.collection('comments').add({
      data: commentData
    })

    // 返回成功结果
    return {
      success: true,
      data: {
        commentId: result._id,
        momentId: momentId,
        userId: openid,
        content: content.trim(),
        createTime: commentData.createTime,
        userInfo: userInfo
      }
    }
  } catch (error) {
    console.error('添加评论失败:', error)
    return {
      success: false,
      error: error.message
    }
  }
}