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

    // 获取动态信息以验证其存在性
    const momentResult = await db.collection('moments').doc(momentId).get()
    if (!momentResult.data || momentResult.data.length === 0) {
      return {
        success: false,
        error: '动态不存在'
      }
    }

    // 获取该动态的所有点赞记录
    const likesResult = await db.collection('likes')
      .where({
        momentId: momentId
      })
      .orderBy('createTime', 'desc')
      .get()

    // 规范化点赞数据，避免历史脏数据导致点赞数和状态异常
    const normalizedLikes = likesResult.data.map(like => ({
      ...like,
      userInfo: (like.userInfo && like.userInfo.nickName)
        ? like.userInfo
        : {
            nickName: '未知用户',
            avatarUrl: ''
          }
    }))

    // 计算总点赞数（使用完整数据，不再过滤无效 userInfo）
    const likeCount = normalizedLikes.length

    // 检查当前用户是否已点赞
    const isUserLiked = normalizedLikes.some(like => like.userId === openid)

    // 返回结果
    return {
      success: true,
      data: {
        likes: normalizedLikes,
        likeCount: likeCount,
        isUserLiked: isUserLiked,
        momentId: momentId
      }
    }
  } catch (error) {
    console.error('获取点赞列表失败:', error)
    return {
      success: false,
      error: error.message
    }
  }
}