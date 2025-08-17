import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../common/services/prisma.service';
import { TencentCloudCosService } from '../../common/TencentCloudCos/TencentCloudCos.service';
import { AlibabaWanxiangVideoService } from './alibaba-wanxiang-video.service';
import { CosUrlOptimizer } from '../../common/utils/cos-url-optimizer';
import axios from 'axios';

@Injectable()
export class VideoTaskSchedulerService {
  private readonly logger = new Logger(VideoTaskSchedulerService.name);
  private readonly processingTasks = new Set<string>();

  constructor(
    private prisma: PrismaService,
    private tencentCloudCosService: TencentCloudCosService,
    private alibabaWanxiangVideoService: AlibabaWanxiangVideoService,
    private cosUrlOptimizer: CosUrlOptimizer,
  ) {}

  /**
   * 每30秒检查一次pending状态的视频任务
   */
  @Cron(CronExpression.EVERY_30_SECONDS)
  async checkPendingVideoTasks() {
    this.logger.log('开始检查pending状态的视频任务');

    // 检查数据库连接健康状态
    const isHealthy = await this.prisma.healthCheck();
    if (!isHealthy) {
      this.logger.warn('数据库连接不健康，跳过本次检查');
      return;
    }

    try {
      // 查询所有pending和processing状态的视频任务
      const pendingVideos = await this.prisma.video_generations.findMany({
        where: {
          status: {
            in: ['pending', 'processing']
          }
        },
        orderBy: {
          createdAt: 'asc'
        }
      });

      this.logger.log(`找到 ${pendingVideos.length} 个待处理的视频任务`);

      // 限制并发数量，避免数据库连接池耗尽
      const BATCH_SIZE = 3; // 最多同时处理3个任务
      for (let i = 0; i < pendingVideos.length; i += BATCH_SIZE) {
        const batch = pendingVideos.slice(i, i + BATCH_SIZE);
        const promises = batch.map(video => this.processVideoTask(video));
        await Promise.allSettled(promises);
        
        // 批次间稍作延迟，减少数据库压力
        if (i + BATCH_SIZE < pendingVideos.length) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }

    } catch (error) {
      this.logger.error('检查pending视频任务时出错:', error.message);
    }
  }

  /**
   * 处理单个视频任务
   */
  private async processVideoTask(video: any) {
    // 防止重复处理同一个任务
    if (this.processingTasks.has(video.id)) {
      return;
    }

    this.processingTasks.add(video.id);

    try {
      this.logger.log(`处理视频任务: ${video.id}, 任务ID: ${video.taskId}`);

      // 查询阿里云任务状态
      const taskResult = await this.alibabaWanxiangVideoService.getVideoTaskResult(video.taskId);
      
      let newStatus = video.status;
      let videoUrl = video.videoUrl;
      let errorMessage = video.errorMessage;
      let actualDuration = video.duration;

      if (taskResult.status === 'SUCCEEDED') {
        this.logger.log(`视频任务 ${video.id} 生成成功，开始上传到COS`);
        
        // 视频生成成功，上传到COS
        try {
          videoUrl = await this.uploadVideoToCos(
            taskResult.videoUrl,
            video.userId,
            video.prompt,
            video.provider
          );
          newStatus = 'completed';
          actualDuration = taskResult.duration || video.duration;
          this.logger.log(`视频任务 ${video.id} 已完成，COS URL: ${videoUrl}`);
        } catch (uploadError) {
          this.logger.error(`视频任务 ${video.id} COS上传失败:`, uploadError.message);
          // COS上传失败，仍然标记为完成但使用原始URL
          videoUrl = taskResult.videoUrl;
          newStatus = 'completed';
          actualDuration = taskResult.duration || video.duration;
        }
      } else if (taskResult.status === 'FAILED') {
        this.logger.log(`视频任务 ${video.id} 生成失败: ${taskResult.error}`);
        newStatus = 'failed';
        errorMessage = taskResult.error;
      } else if (taskResult.status === 'RUNNING') {
        // 任务仍在运行中，更新状态为processing
        if (video.status === 'pending') {
          newStatus = 'processing';
          this.logger.log(`视频任务 ${video.id} 状态更新为processing`);
        }
      }

      // 更新数据库（带重试机制）
      if (newStatus !== video.status || videoUrl !== video.videoUrl) {
        await this.updateVideoWithRetry(video.id, {
          status: newStatus,
          videoUrl,
          errorMessage,
          duration: actualDuration,
          updatedAt: new Date(),
        });
        this.logger.log(`视频任务 ${video.id} 状态已更新: ${video.status} -> ${newStatus}`);
      }

    } catch (error) {
      this.logger.error(`处理视频任务 ${video.id} 时出错:`, error.message);
      
      // 如果查询任务状态失败，可能是网络问题，不更新状态
      // 但如果是任务不存在等错误，可以考虑标记为失败
      if (error.message.includes('任务不存在') || error.message.includes('TASK_NOT_FOUND')) {
        try {
          await this.updateVideoWithRetry(video.id, {
            status: 'failed',
            errorMessage: '任务不存在或已过期',
            updatedAt: new Date(),
          });
          this.logger.log(`视频任务 ${video.id} 标记为失败: 任务不存在`);
        } catch (updateError) {
          this.logger.error(`无法更新视频任务 ${video.id} 状态为失败:`, updateError.message);
        }
      }
    } finally {
      this.processingTasks.delete(video.id);
    }
  }

  /**
   * 带重试机制的数据库更新
   */
  private async updateVideoWithRetry(videoId: string, data: any, maxRetries = 3): Promise<void> {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        await this.prisma.video_generations.update({
          where: { id: videoId },
          data,
        });
        return; // 成功则返回
      } catch (error) {
        this.logger.warn(`视频任务 ${videoId} 数据库更新失败 (尝试 ${attempt}/${maxRetries}):`, error.message);
        
        if (attempt === maxRetries) {
          throw error; // 最后一次尝试失败则抛出错误
        }
        
        // 等待一段时间后重试
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
      }
    }
  }

  /**
   * 上传视频到COS
   */
  private async uploadVideoToCos(
    videoUrl: string,
    userId: string,
    prompt: string,
    provider: string
  ): Promise<string> {
    try {
      // 下载视频文件
      const response = await axios.get(videoUrl, {
        responseType: 'arraybuffer',
        timeout: 300000, // 5分钟超时
      });
      
      const videoBuffer = Buffer.from(response.data);
      
      // 生成COS存储路径
      const timestamp = Date.now();
      const randomStr = Math.random().toString(36).substring(2, 8);
      const cosKey = `videos/${provider}/${userId}/${timestamp}_${randomStr}.mp4`;
      
      // 上传到COS
      const cosLocation = await this.tencentCloudCosService.create(videoBuffer, cosKey);
      
      // 使用优化的URL生成方法
      const optimizedUrl = this.cosUrlOptimizer.generateOptimizedUrl(cosLocation);
      
      this.logger.log(`视频上传成功: ${cosKey} -> ${optimizedUrl}`);
      return optimizedUrl;
    } catch (error) {
      this.logger.error('上传视频到COS失败:', error.message);
      throw error;
    }
  }

  /**
   * 手动触发检查（用于测试）
   */
  async manualCheck() {
    this.logger.log('手动触发pending视频任务检查');
    await this.checkPendingVideoTasks();
  }

  /**
   * 获取当前处理中的任务数量
   */
  getProcessingTasksCount(): number {
    return this.processingTasks.size;
  }
}