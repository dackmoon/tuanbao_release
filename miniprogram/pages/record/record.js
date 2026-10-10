// pages/record/record.js
Page({

  /**
   * 页面的初始数据
   */
  data: {
    userInfo: null,
    isLoggedIn: false,
    moments: [],
    searchKeyword: '',
    isLoading: false,
    isRefreshing: false,
    loadAll: false,
    pageSize: 10,
    currentPage: 0,
    showCommentInput: false,
    currentMomentId: '',
    currentMomentIndex: -1,
    commentContent: '',
    showPublishModal: false,
    newMoment: {
      content: '',
      images: [],
      video: ''
    }
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {
    this.checkLoginStatus();
    this.loadMoments();
  },

  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady() {

  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow() {
    // 同步自定义（浮空）tabBar 的选中态——custom tabBar 需各页自行同步
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2, hidden: false })
    }
    this.checkLoginStatus();
  },

  /**
   * 生命周期函数--监听页面隐藏
   */
  onHide() {

  },

  /**
   * 生命周期函数--监听页面卸载
   */
  onUnload() {

  },

  /**
   * 页面相关事件处理函数--监听用户下拉动作
   */
  onPullDownRefresh() {
    this.refreshMoments();
  },

  /**
   * 页面上拉触底事件的处理函数
   */
  onReachBottom() {
    if (!this.data.loadAll && !this.data.isLoading) {
      this.loadMoreMoments();
    }
  },

  /**
   * 用户点击右上角分享
   */
  onShareAppMessage() {
    return {
      title: '团宝儿的家园 - 动态',
      path: '/pages/record/record'
    }
  },

  // 检查登录状态
  checkLoginStatus() {
    const app = getApp();
    const userInfo = app.globalData.userInfo;
    const isLoggedIn = app.globalData.isLoggedIn;
    const userId = app.globalData.userId;

    this.setData({
      userInfo: userInfo,
      isLoggedIn: isLoggedIn,
      userId: userId
    });

    if (!isLoggedIn) {
      wx.showToast({
        title: '请先登录',
        icon: 'none',
        duration: 2000
      });
    }
  },

  // 加载动态列表
  loadMoments() {
    if (this.data.isLoading) return;

    this.setData({
      isLoading: true,
      currentPage: 0,
      loadAll: false
    });

    const db = wx.cloud.database();
    const _ = db.command;
    const $ = _.aggregate;
    
    // 构建查询条件
    let query = {};
    if (this.data.searchKeyword) {
      query.content = db.RegExp({
        regexp: this.data.searchKeyword,
        options: 'i'
      });
    }

    db.collection('moments')
      .where(query)
      .orderBy('createTime', 'desc')
      .limit(this.data.pageSize)
      .get()
      .then(res => {
        const moments = res.data;
        
        if (moments.length < this.data.pageSize) {
          this.setData({ loadAll: true });
        }

        // 处理每条动态的时间显示和点赞状态
        const processedMoments = this.processMomentsData(moments);
        
        // 获取每条动态的点赞和评论信息
        this.fetchLikesAndComments(processedMoments);
      })
      .catch(err => {
        console.error('获取动态列表失败:', err);
        wx.showToast({
          title: '获取动态失败',
          icon: 'none'
        });
        this.setData({ isLoading: false });
      });
  },

  // 加载更多动态
  loadMoreMoments() {
    if (this.data.isLoading || this.data.loadAll) return;

    this.setData({
      isLoading: true,
      currentPage: this.data.currentPage + 1
    });

    const db = wx.cloud.database();
    const _ = db.command;
    
    // 构建查询条件
    let query = {};
    if (this.data.searchKeyword) {
      query.content = db.RegExp({
        regexp: this.data.searchKeyword,
        options: 'i'
      });
    }

    db.collection('moments')
      .where(query)
      .orderBy('createTime', 'desc')
      .skip(this.data.currentPage * this.data.pageSize)
      .limit(this.data.pageSize)
      .get()
      .then(res => {
        const newMoments = res.data;
        
        if (newMoments.length < this.data.pageSize) {
          this.setData({ loadAll: true });
        }

        if (newMoments.length > 0) {
          // 处理每条动态的时间显示和点赞状态
          const processedMoments = this.processMomentsData(newMoments);
          
          // 获取每条动态的点赞和评论信息
          this.fetchLikesAndComments(processedMoments, true);
        } else {
          this.setData({ 
            isLoading: false,
            loadAll: true
          });
        }
      })
      .catch(err => {
        console.error('加载更多动态失败:', err);
        wx.showToast({
          title: '加载更多失败',
          icon: 'none'
        });
        this.setData({ isLoading: false });
      });
  },

  // 刷新动态列表
  refreshMoments() {
    this.setData({
      isRefreshing: true,
      searchKeyword: ''
    });

    // 清空现有数据并重新加载
    this.setData({
      moments: [],
      currentPage: 0,
      loadAll: false
    });

    this.loadMoments();

    wx.stopPullDownRefresh();
  },

  // 处理动态数据
  processMomentsData(moments) {
    const now = new Date();
    
    return moments.map(item => {
      // 处理创建时间的显示
      const createTime = new Date(item.createTime);
      const diff = now - createTime;
      const minute = 1000 * 60;
      const hour = minute * 60;
      const day = hour * 24;
      
      let timeText = '';
      if (diff < minute) {
        timeText = '刚刚';
      } else if (diff < hour) {
        timeText = Math.floor(diff / minute) + '分钟前';
      } else if (diff < day) {
        timeText = Math.floor(diff / hour) + '小时前';
      } else if (diff < day * 30) {
        timeText = Math.floor(diff / day) + '天前';
      } else {
        const year = createTime.getFullYear();
        const month = createTime.getMonth() + 1;
        const date = createTime.getDate();
        timeText = `${year}-${month < 10 ? '0' + month : month}-${date < 10 ? '0' + date : date}`;
      }
      
      return {
        ...item,
        createTime: timeText,
        isLiked: false, // 默认未点赞，后续会更新
        likeLoading: false,
        likeCount: 0,
        commentCount: 0,
        likes: [],
        comments: []
      };
    });
  },

  // 获取点赞和评论信息
  fetchLikesAndComments(moments, isLoadMore = false) {
    // 使用批量获取互动信息的云函数，以提高性能和数据一致性
    const momentIds = moments.map(item => item._id);

    wx.cloud.callFunction({
      name: 'getMomentsInteractions',
      data: {
        momentIds: momentIds
      }
    })
    .then(res => {
      if (res.result.success) {
        const { interactions } = res.result.data;

        // 遍历每个动态并更新其互动信息
        moments.forEach((moment, index) => {
          const interaction = interactions[moment._id];
          if (interaction) {
            // 更新点赞相关信息
            moment.likeCount = interaction.likeCount;
            moment.isLiked = interaction.isUserLiked;
            moment.likes = interaction.likes;
            moment.commentCount = interaction.commentCount;
            moment.comments = interaction.comments;

            // 生成点赞文本 - 增加对userInfo的检查
            if (interaction.likes.length > 0) {
              const likeUsers = interaction.likes
                .filter(like => like.userInfo && like.userInfo.nickName) // 确保userInfo存在且有nickName
                .map(like => like.userInfo.nickName);

              if (likeUsers.length > 0) {
                moment.likesText = likeUsers.slice(0, 3).join('、');
                if (interaction.likes.length > 3) {
                  moment.likesText += `等${interaction.likes.length}人`;
                }
              } else {
                moment.likesText = '';
              }
            } else {
              moment.likesText = '';
            }
          }
        });

        // 更新数据
        if (isLoadMore) {
          this.setData({
            moments: [...this.data.moments, ...moments],
            isLoading: false
          });
        } else {
          this.setData({
            moments: moments,
            isLoading: false,
            isRefreshing: false
          });
        }
      } else {
        console.error('获取互动信息失败:', res.result.error);

        // 即使获取点赞和评论失败，也显示动态列表
        if (isLoadMore) {
          this.setData({
            moments: [...this.data.moments, ...moments],
            isLoading: false
          });
        } else {
          this.setData({
            moments: moments,
            isLoading: false,
            isRefreshing: false
          });
        }
      }
    })
    .catch(err => {
      console.error('调用云函数获取互动信息失败:', err);

      // 即使获取点赞和评论失败，也显示动态列表
      if (isLoadMore) {
        this.setData({
          moments: [...this.data.moments, ...moments],
          isLoading: false
        });
      } else {
        this.setData({
          moments: moments,
          isLoading: false,
          isRefreshing: false
        });
      }
    });
  },

  // 同步单条动态的互动信息（点赞/评论）
  syncSingleMomentInteraction(momentId, index) {
    return wx.cloud.callFunction({
      name: 'getMomentsInteractions',
      data: {
        momentIds: [momentId]
      }
    }).then(res => {
      if (!res.result.success) {
        throw new Error(res.result.error || '刷新互动信息失败');
      }

      const interaction = res.result.data.interactions[momentId];
      if (!interaction) return;

      const moments = [...this.data.moments];
      if (!moments[index]) return;

      moments[index].isLiked = interaction.isUserLiked;
      moments[index].likeLoading = false;
      moments[index].likeCount = interaction.likeCount;
      moments[index].likes = interaction.likes;
      moments[index].commentCount = interaction.commentCount;
      moments[index].comments = interaction.comments;

      if (interaction.likes.length > 0) {
        const likeUsers = interaction.likes
          .filter(like => like.userInfo && like.userInfo.nickName)
          .map(like => like.userInfo.nickName);
        moments[index].likesText = likeUsers.slice(0, 3).join('、');
        if (interaction.likes.length > 3) {
          moments[index].likesText += `等${interaction.likes.length}人`;
        }
      } else {
        moments[index].likesText = '';
      }

      this.setData({ moments });
    });
  },

  // 搜索输入
  onSearchInput(e) {
    this.setData({
      searchKeyword: e.detail.value
    });
  },

  // 执行搜索
  onSearch() {
    this.loadMoments();
  },

  // 显示发布动态弹窗
  showPublishModal() {
    if (!this.data.isLoggedIn) {
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      });
      return;
    }
    
    this.setData({
      showPublishModal: true,
      newMoment: {
        content: '',
        images: [],
        video: ''
      }
    });
  },

  // 隐藏发布动态弹窗
  hidePublishModal() {
    this.setData({
      showPublishModal: false
    });
  },

  // 动态内容输入
  onContentInput(e) {
    this.setData({
      'newMoment.content': e.detail.value
    });
  },

  // 选择图片
  chooseImage() {
    const count = 9 - this.data.newMoment.images.length;
    if (count <= 0) {
      wx.showToast({
        title: '最多选择9张图片',
        icon: 'none'
      });
      return;
    }
    
    wx.chooseImage({
      count: count,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: res => {
        const tempFilePaths = res.tempFilePaths;
        
        // 显示上传中
        wx.showLoading({
          title: '上传中...',
          mask: true
        });
        
        // 上传图片到云存储
        const uploadTasks = tempFilePaths.map(filePath => {
          const cloudPath = `moments/${this.data.userId}/${Date.now()}_${Math.random().toString(36).substr(2)}.${filePath.match(/\.(\w+)$/)[1]}`;
          return wx.cloud.uploadFile({
            cloudPath: cloudPath,
            filePath: filePath
          });
        });
        
        Promise.all(uploadTasks)
          .then(results => {
            const fileIDs = results.map(res => res.fileID);
            
            this.setData({
              'newMoment.images': [...this.data.newMoment.images, ...fileIDs]
            });
            
            wx.hideLoading();
          })
          .catch(err => {
            console.error('上传图片失败:', err);
            wx.hideLoading();
            wx.showToast({
              title: '上传图片失败',
              icon: 'none'
            });
          });
      }
    });
  },

  // 选择视频
  chooseVideo() {
    if (this.data.newMoment.video) {
      wx.showToast({
        title: '只能选择一个视频',
        icon: 'none'
      });
      return;
    }
    
    if (this.data.newMoment.images.length > 0) {
      wx.showToast({
        title: '不能同时选择图片和视频',
        icon: 'none'
      });
      return;
    }
    
    wx.chooseVideo({
      sourceType: ['album', 'camera'],
      maxDuration: 60,
      camera: 'back',
      success: res => {
        const tempFilePath = res.tempFilePath;
        
        // 显示上传中
        wx.showLoading({
          title: '上传中...',
          mask: true
        });
        
        // 上传视频到云存储
        const cloudPath = `moments/${this.data.userId}/${Date.now()}_${Math.random().toString(36).substr(2)}.mp4`;
        wx.cloud.uploadFile({
          cloudPath: cloudPath,
          filePath: tempFilePath,
          success: res => {
            this.setData({
              'newMoment.video': res.fileID
            });
            wx.hideLoading();
          },
          fail: err => {
            console.error('上传视频失败:', err);
            wx.hideLoading();
            wx.showToast({
              title: '上传视频失败',
              icon: 'none'
            });
          }
        });
      }
    });
  },

  // 删除图片
  deleteImage(e) {
    const index = e.currentTarget.dataset.index;
    const images = [...this.data.newMoment.images];
    const deletedFileID = images.splice(index, 1)[0];
    
    // 从云存储中删除文件
    wx.cloud.deleteFile({
      fileList: [deletedFileID],
      success: res => {
        console.log('删除文件成功:', res);
      },
      fail: err => {
        console.error('删除文件失败:', err);
      }
    });
    
    this.setData({
      'newMoment.images': images
    });
  },

  // 删除视频
  deleteVideo() {
    const videoFileID = this.data.newMoment.video;
    
    // 从云存储中删除文件
    wx.cloud.deleteFile({
      fileList: [videoFileID],
      success: res => {
        console.log('删除文件成功:', res);
      },
      fail: err => {
        console.error('删除文件失败:', err);
      }
    });
    
    this.setData({
      'newMoment.video': ''
    });
  },

  // 发布动态
  publishMoment() {
    if (!this.data.newMoment.content && this.data.newMoment.images.length === 0 && !this.data.newMoment.video) {
      wx.showToast({
        title: '请输入内容或上传图片/视频',
        icon: 'none'
      });
      return;
    }
    
    wx.showLoading({
      title: '发布中...',
      mask: true
    });
    
    const db = wx.cloud.database();
    
    // 创建动态数据
    const momentData = {
      content: this.data.newMoment.content,
      images: this.data.newMoment.images,
      video: this.data.newMoment.video,
      userId: this.data.userId,
      userInfo: {
        nickName: this.data.userInfo.nickName,
        avatarUrl: this.data.userInfo.avatarUrl
      },
      createTime: db.serverDate(),
      updateTime: db.serverDate()
    };
    
    // 保存到云数据库
    db.collection('moments')
      .add({
        data: momentData
      })
      .then(res => {
        wx.hideLoading();
        wx.showToast({
          title: '发布成功',
          icon: 'success'
        });
        
        this.setData({
          showPublishModal: false
        });
        
        // 刷新动态列表
        this.refreshMoments();
      })
      .catch(err => {
        console.error('发布动态失败:', err);
        wx.hideLoading();
        wx.showToast({
          title: '发布失败',
          icon: 'none'
        });
      });
  },

  // 点赞/取消点赞
  toggleLike(e) {
    if (!this.data.isLoggedIn) {
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      });
      return;
    }

    const momentId = e.currentTarget.dataset.id;
    const index = e.currentTarget.dataset.index;
    const currentMoment = this.data.moments[index];
    if (!currentMoment || currentMoment.likeLoading) return;
    const isLiked = currentMoment.isLiked;
    const previousLikeCount = currentMoment.likeCount || 0;

    // 在发送请求前先更新UI以提供即时反馈
    const moments = [...this.data.moments];
    moments[index].isLiked = !isLiked;
    moments[index].likeLoading = true;
    moments[index].likeCount = isLiked
      ? Math.max(0, previousLikeCount - 1)
      : previousLikeCount + 1;
    this.setData({
      moments: moments
    });

    wx.cloud.callFunction({
      name: isLiked ? 'removeLike' : 'addLike',
      data: {
        momentId: momentId
      }
    })
    .then(res => {
      if (!res.result.success) {
        throw new Error(res.result.error || '操作失败');
      }
      return this.syncSingleMomentInteraction(momentId, index);
    })
    .catch(err => {
      // 请求失败，回滚UI状态
      const rollbackMoments = [...this.data.moments];
      if (rollbackMoments[index]) {
        rollbackMoments[index].isLiked = isLiked;
        rollbackMoments[index].likeCount = previousLikeCount;
        rollbackMoments[index].likeLoading = false;
      }
      this.setData({
        moments: rollbackMoments
      });

      console.error('点赞操作失败:', err);
      wx.showToast({
        title: err.message || '操作失败',
        icon: 'none'
      });
    })
    .finally(() => {
      const latestMoments = [...this.data.moments];
      if (latestMoments[index]) {
        latestMoments[index].likeLoading = false;
        this.setData({ moments: latestMoments });
      }
    });
  },

  // 显示评论输入框
  showCommentInput(e) {
    if (!this.data.isLoggedIn) {
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      });
      return;
    }
    
    const momentId = e.currentTarget.dataset.id;
    const index = e.currentTarget.dataset.index;
    
    this.setData({
      showCommentInput: true,
      currentMomentId: momentId,
      currentMomentIndex: index,
      commentContent: ''
    });

    this.toggleTabBar(true);
  },

  // 显隐自定义（浮空）tabBar：评论输入时让它让位，避免与输入框/键盘重叠
  toggleTabBar(hidden) {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ hidden });
    }
  },

  // 隐藏评论输入框
  hideCommentInput() {
    this.setData({
      showCommentInput: false,
      currentMomentId: '',
      currentMomentIndex: -1,
      commentContent: ''
    });

    this.toggleTabBar(false);
  },

  // 评论内容输入
  onCommentInput(e) {
    this.setData({
      commentContent: e.detail.value
    });
  },

  // 提交评论
  submitComment() {
    if (!this.data.commentContent.trim()) {
      wx.showToast({
        title: '请输入评论内容',
        icon: 'none'
      });
      return;
    }

    // 调用云函数添加评论
    wx.cloud.callFunction({
      name: 'addComment',
      data: {
        momentId: this.data.currentMomentId,
        content: this.data.commentContent
      }
    })
    .then(res => {
      if (res.result.success) {
        // 更新本地数据
        const moments = [...this.data.moments];
        const index = this.data.currentMomentIndex;

        // 添加新评论
        const newComment = {
          _id: res.result.data.commentId,
          momentId: this.data.currentMomentId,
          content: this.data.commentContent,
          userId: this.data.userId,
          userInfo: {
            nickName: this.data.userInfo.nickName,
            avatarUrl: this.data.userInfo.avatarUrl
          },
          createTime: new Date()
        };
        moments[index].comments.push(newComment);
        moments[index].commentCount++;

        this.setData({
          moments: moments,
          showCommentInput: false,
          commentContent: ''
        });

        this.toggleTabBar(false);

        wx.showToast({
          title: '评论成功',
          icon: 'success'
        });
      } else {
        console.error('评论失败:', res.result.error);
        wx.showToast({
          title: res.result.error || '评论失败',
          icon: 'none'
        });
      }
    })
    .catch(err => {
      console.error('评论失败:', err);
      wx.showToast({
        title: '评论失败',
        icon: 'none'
      });
    });
  },

  // 显示操作菜单
  showActionSheet(e) {
    const momentId = e.currentTarget.dataset.id;
    
    // 所有用户都显示编辑和删除选项
    const itemList = ['编辑', '删除'];
    
    wx.showActionSheet({
      itemList: itemList,
      success: res => {
        if (res.tapIndex === 0) {
          // 编辑动态
          this.navigateToEdit(momentId);
        } else if (res.tapIndex === 1) {
          // 删除动态
          this.deleteMoment(momentId);
        }
      }
    });
  },

  // 跳转到编辑页面
  navigateToEdit(momentId) {
    wx.navigateTo({
      url: `/pages/record/edit/edit?id=${momentId}`
    });
  },

  // 删除动态
  deleteMoment(momentId) {
    wx.showModal({
      title: '提示',
      content: '确定要删除这条动态吗？',
      success: res => {
        if (res.confirm) {
          wx.showLoading({
            title: '删除中...',
            mask: true
          });

          // 使用云函数方式删除动态和相关数据
          // 首先删除动态本身（仍然使用数据库API，因为没有专门的云函数）
          const db = wx.cloud.database();

          // 删除动态
          db.collection('moments')
            .doc(momentId)
            .remove()
            .then(() => {
              // 删除相关的点赞和评论（可以通过云函数实现，但现在我们仍需要通过数据库操作）
              const deletePromises = [
                db.collection('likes').where({ momentId: momentId }).remove(),
                db.collection('comments').where({ momentId: momentId }).remove()
              ];

              return Promise.all(deletePromises);
            })
            .then(() => {
              wx.hideLoading();
              wx.showToast({
                title: '删除成功',
                icon: 'success'
              });

              // 更新本地数据
              const moments = this.data.moments.filter(item => item._id !== momentId);
              this.setData({
                moments: moments
              });
            })
            .catch(err => {
              console.error('删除动态失败:', err);
              wx.hideLoading();
              wx.showToast({
                title: '删除失败',
                icon: 'none'
              });
            });
        }
      }
    });
  },

  // 跳转到动态详情页
  navigateToDetail(e) {
    const momentId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/record/detail/detail?id=${momentId}`
    });
  },

  // 预览图片
  previewImage(e) {
    const urls = e.currentTarget.dataset.urls;
    const current = e.currentTarget.dataset.current;
    
    wx.previewImage({
      urls: urls,
      current: current
    });
  }
})