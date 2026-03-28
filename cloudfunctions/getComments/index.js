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

    // 获取该动态的所有评论记录
    const commentsResult = await db.collection('comments')
      .where({
        momentId: momentId
      })
      .orderBy('createTime', 'asc')
      .get()

    // 计算总评论数
    const commentCount = commentsResult.data.length

    // 处理评论数据，添加用户是否可以删除的信息
    const processedComments = commentsResult.data.map(comment => {
      // 检查是否是评论作者或动态作者
      const canDelete = comment.userId === openid ||
        momentResult.data[0]._openid === openid

      return {
        ...comment,
        canDelete: canDelete
      }
    })

    // 返回结果
    return {
      success: true,
      data: {
        comments: processedComments,
        commentCount: commentCount,
        momentId: momentId
      }
    }
  } catch (error) {
    console.error('获取评论列表失败:', error)
    return {
      success: false,
      error: error.message
    }
  }
}