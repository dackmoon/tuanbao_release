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
    const { momentIds } = event

    // 验证参数
    if (!momentIds || !Array.isArray(momentIds) || momentIds.length === 0) {
      return {
        success: false,
        error: '缺少必要参数：momentIds（必须是数组）'
      }
    }

    if (momentIds.length > 50) { // 设置最大数量限制
      return {
        success: false,
        error: 'momentIds 数量不能超过 50 个'
      }
    }

    // 验证所有动态是否存在
    const momentsResult = await db.collection('moments')
      .where({
        _id: _.in(momentIds)
      })
      .get()

    if (momentsResult.data.length !== momentIds.length) {
      return {
        success: false,
        error: '部分动态不存在'
      }
    }

    // 获取所有相关点赞信息
    const likesResult = await db.collection('likes')
      .where({
        momentId: _.in(momentIds)
      })
      .orderBy('createTime', 'desc')
      .get()

    // 获取所有相关评论信息
    const commentsResult = await db.collection('comments')
      .where({
        momentId: _.in(momentIds)
      })
      .orderBy('createTime', 'asc')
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

    // 按动态ID分组点赞和评论
    const likesByMoment = {}
    const commentsByMoment = {}

    // 初始化数据结构
    momentIds.forEach(id => {
      likesByMoment[id] = []
      commentsByMoment[id] = []
    })

    // 按动态ID分组有效点赞数据
    normalizedLikes.forEach(like => {
      if (likesByMoment[like.momentId]) {
        likesByMoment[like.momentId].push(like)
      }
    })

    // 按动态ID分组评论数据
    commentsResult.data.forEach(comment => {
      if (commentsByMoment[comment.momentId]) {
        commentsByMoment[comment.momentId].push(comment)
      }
    })

    // 为每个动态计算互动数据
    const interactions = {}
    momentIds.forEach(momentId => {
      const momentLikes = likesByMoment[momentId] || []
      const momentComments = commentsByMoment[momentId] || []

      // 计算总点赞数
      const likeCount = momentLikes.length

      // 检查当前用户是否已点赞
      const isUserLiked = momentLikes.some(like => like.userId === openid)

      // 计算评论总数
      const commentCount = momentComments.length

      interactions[momentId] = {
        likes: momentLikes,
        likeCount: likeCount,
        isUserLiked: isUserLiked,
        comments: momentComments,
        commentCount: commentCount,
        momentId: momentId
      }
    })

    // 返回结果
    return {
      success: true,
      data: {
        interactions: interactions,
        momentIds: momentIds
      }
    }
  } catch (error) {
    console.error('批量获取动态互动信息失败:', error)
    return {
      success: false,
      error: error.message
    }
  }
}