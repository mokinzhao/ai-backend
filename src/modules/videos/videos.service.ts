import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/services/prisma.service';
import { TencentCloudCosService } from '../../common/TencentCloudCos/TencentCloudCos.service';
import { VideoGenerationStrategyFactory } from './strategies/video-generation-strategy.factory';
import { AlibabaWanxiangVideoService } from './alibaba-wanxiang-video.service';
import { CosUrlOptimizer } from '../../common/utils/cos-url-optimizer';
import axios from 'axios';

@Injectable()
export class VideosService {
  private readonly logger = new Logger(VideosService.name);

  constructor(
    private prisma: PrismaService,
    private tencentCloudCosService: TencentCloudCosService,
    private videoGenerationStrategyFactory: VideoGenerationStrategyFactory,
    private alibabaWanxiangVideoService: AlibabaWanxiangVideoService,
    private cosUrlOptimizer: CosUrlOptimizer,
  ) {}

  /**
   * 生成视频
   */
  async generateVideo(
    userId: string,
    prompt: string,
    options: {
      provider?: string;
      resolution?: string;
      aspectRatio?: string;
      duration?: number;
      fps?: number;
    } = {}
  ) {
    const {
      provider = 'alibaba',
      resolution = '1280x720',
      aspectRatio = '16:9',
      duration = 6,
      fps = 24
    } = options;

    try {
      // 获取对应的生成策略
      const strategy = this.videoGenerationStrategyFactory.getStrategy(provider);

      // 生成视频（异步）
      const result = await strategy.generateVideo(
        prompt,
        { resolution, aspectRatio, duration, fps },
        { userId }
      );

      // 保存到数据库
      const videoGeneration = await this.prisma.video_generations.create({
        data: {
          userId,
          provider,
          prompt,
          taskId: result.taskId,
          status: 'pending',
          resolution,
          aspectRatio,
          duration: result.duration || duration,
          fps,
        },
      });

      this.logger.log(`视频生成任务已创建，ID: ${videoGeneration.id}, 任务ID: ${result.taskId}`);

      return {
        id: videoGeneration.id,
        taskId: result.taskId,
        status: 'pending',
        provider,
        prompt,
        resolution,
        aspectRatio,
        duration: result.duration || duration,
        fps,
        createdAt: videoGeneration.createdAt,
      };
    } catch (error) {
      this.logger.error('视频生成失败:', error.message);
      throw error;
    }
  }

  /**
   * 查询视频生成状态
   */
  async getVideoStatus(id: string, userId: string) {
    const videoGeneration = await this.prisma.video_generations.findFirst({
      where: {
        id,
        userId,
      },
    });

    if (!videoGeneration) {
      throw new NotFoundException('视频生成记录不存在');
    }

    // 如果状态不是最终状态，查询最新状态
    if (videoGeneration.status === 'pending' || videoGeneration.status === 'processing') {
      try {
        const taskResult = await this.alibabaWanxiangVideoService.getVideoTaskResult(
          videoGeneration.taskId
        );

        let newStatus = videoGeneration.status;
        let videoUrl = videoGeneration.videoUrl;
        let errorMessage = videoGeneration.errorMessage;
        let actualDuration = videoGeneration.duration;

        if (taskResult.status === 'SUCCEEDED') {
          newStatus = 'completed';
          // 如果视频还没有上传到COS，先上传
          if (taskResult.videoUrl && !videoGeneration.videoUrl) {
            try {
              videoUrl = await this.uploadVideoToCos(
                taskResult.videoUrl,
                userId,
                videoGeneration.prompt,
                videoGeneration.provider
              );
              this.logger.log(`视频已上传到COS: ${videoUrl}`);
            } catch (error) {
              this.logger.error('视频上传到COS失败:', error.message);
              // 如果COS上传失败，仍然使用原始URL
              videoUrl = taskResult.videoUrl;
            }
          } else {
            videoUrl = videoGeneration.videoUrl || taskResult.videoUrl;
          }
          actualDuration = taskResult.duration || videoGeneration.duration;
        } else if (taskResult.status === 'FAILED') {
          newStatus = 'failed';
          errorMessage = taskResult.error;
        } else if (taskResult.status === 'RUNNING') {
          newStatus = 'processing';
        }

        // 更新数据库状态
        if (newStatus !== videoGeneration.status || videoUrl !== videoGeneration.videoUrl) {
          await this.prisma.video_generations.update({
            where: { id },
            data: {
              status: newStatus,
              videoUrl,
              errorMessage,
              duration: actualDuration,
              updatedAt: new Date(),
            },
          });
        }

        return {
          id: videoGeneration.id,
          status: newStatus,
          provider: videoGeneration.provider,
          prompt: videoGeneration.prompt,
          videoUrl,
          resolution: videoGeneration.resolution,
          aspectRatio: videoGeneration.aspectRatio,
          duration: actualDuration,
          fps: videoGeneration.fps,
          errorMessage,
          createdAt: videoGeneration.createdAt,
          updatedAt: new Date(),
        };
      } catch (error) {
        this.logger.error(`查询视频任务状态失败: ${error.message}`);
        // 返回数据库中的状态
      }
    }

    return {
      id: videoGeneration.id,
      status: videoGeneration.status,
      provider: videoGeneration.provider,
      prompt: videoGeneration.prompt,
      videoUrl: videoGeneration.videoUrl,
      resolution: videoGeneration.resolution,
      aspectRatio: videoGeneration.aspectRatio,
      duration: videoGeneration.duration,
      fps: videoGeneration.fps,
      errorMessage: videoGeneration.errorMessage,
      createdAt: videoGeneration.createdAt,
      updatedAt: videoGeneration.updatedAt,
    };
  }

  /**
   * 获取用户的视频生成历史
   */
  async getVideoHistory(
    userId: string,
    options: {
      page?: number;
      limit?: number;
      provider?: string;
    } = {}
  ) {
    const { page = 1, limit = 20, provider } = options;
    const skip = (page - 1) * limit;

    const where = {
      userId,
      ...(provider && { provider }),
    };

    const [videos, total] = await Promise.all([
      this.prisma.video_generations.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.video_generations.count({ where }),
    ]);

    return {
      videos: videos.map(video => ({
        id: video.id,
        status: video.status,
        provider: video.provider,
        prompt: video.prompt,
        videoUrl: video.videoUrl,
        resolution: video.resolution,
        aspectRatio: video.aspectRatio,
        duration: video.duration,
        fps: video.fps,
        errorMessage: video.errorMessage,
        createdAt: video.createdAt,
        updatedAt: video.updatedAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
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
   * 删除视频生成记录
   */
  async deleteVideo(id: string, userId: string) {
    const videoGeneration = await this.prisma.video_generations.findFirst({
      where: {
        id,
        userId,
      },
    });

    if (!videoGeneration) {
      throw new NotFoundException('视频生成记录不存在');
    }

    await this.prisma.video_generations.delete({
      where: { id },
    });

    this.logger.log(`视频生成记录已删除，ID: ${id}`);
    return { message: '视频生成记录已删除' };
  }

  /**
   * 获取支持的提供商列表
   */
  getSupportedProviders() {
    return this.videoGenerationStrategyFactory.getSupportedProviders();
  }

  /**
   * 获取提供商支持的参数
   */
  getProviderOptions(provider: string) {
    if (provider === 'alibaba') {
      return {
        models: this.alibabaWanxiangVideoService.getSupportedModels(),
        resolutions: this.alibabaWanxiangVideoService.getSupportedResolutions(),
        aspectRatios: this.alibabaWanxiangVideoService.getSupportedAspectRatios(),
        durations: this.alibabaWanxiangVideoService.getSupportedDurations(),
        fps: this.alibabaWanxiangVideoService.getSupportedFps(),
      };
    }
    throw new Error(`不支持的提供商: ${provider}`);
  }
}