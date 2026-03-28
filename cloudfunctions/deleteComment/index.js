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
    const { commentId } = event

    // 验证参数
    if (!commentId) {
      return {
        success: false,
        error: '缺少必要参数：commentId'
      }
    }

    // 获取评论信息
    const commentResult = await db.collection('comments').doc(commentId).get()

    if (!commentResult.data || commentResult.data.length === 0) {
      return {
        success: false,
        error: '评论不存在'
      }
    }

    const comment = commentResult.data[0]

    // 检查权限：只有评论作者或动态作者才能删除评论
    const isCommentAuthor = comment.userId === openid

    // 获取动态信息以检查是否为动态作者
    const momentResult = await db.collection('moments').doc(comment.momentId).get()
    const isMomentAuthor = momentResult.data && momentResult.data.length > 0
      && momentResult.data[0]._openid === openid

    if (!isCommentAuthor && !isMomentAuthor) {
      return {
        success: false,
        error: '没有权限删除此评论'
      }
    }

    // 删除评论记录
    const result = await db.collection('comments').doc(commentId).remove()

    // 返回成功结果
    return {
      success: true,
      data: {
        message: '评论已删除',
        commentId: commentId,
        deleted: true
      }
    }
  } catch (error) {
    console.error('删除评论失败:', error)
    return {
      success: false,
      error: error.message
    }
  }
}