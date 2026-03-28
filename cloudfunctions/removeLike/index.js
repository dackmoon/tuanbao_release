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
    const { momentId } = event

    // 验证参数
    if (!momentId) {
      return {
        success: false,
        error: '缺少必要参数：momentId'
      }
    }

    // 查找用户的点赞记录
    const likeQuery = await db.collection('likes').where({
      momentId: momentId,
      userId: openid
    }).get()

    if (likeQuery.data.length === 0) {
      // 如果没有找到点赞记录，则返回提示
      return {
        success: false,
        error: '尚未对此动态点赞，无法取消'
      }
    }

    const likeRecord = likeQuery.data[0]

    // 删除点赞记录
    const result = await db.collection('likes').doc(likeRecord._id).remove()

    // 返回成功结果
    return {
      success: true,
      data: {
        message: '点赞已取消',
        momentId: momentId,
        userId: openid,
        removed: true
      }
    }
  } catch (error) {
    console.error('取消点赞失败:', error)
    return {
      success: false,
      error: error.message
    }
  }
}