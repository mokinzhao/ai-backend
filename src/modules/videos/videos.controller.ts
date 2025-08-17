import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Query,
  Headers,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { VideosService } from './videos.service';
import { VideoTaskSchedulerService } from './video-task-scheduler.service';

@Controller('videos')
export class VideosController {
  private readonly logger = new Logger(VideosController.name);

  constructor(
    private readonly videosService: VideosService,
    private readonly videoTaskSchedulerService: VideoTaskSchedulerService,
  ) {}

  /**
   * 生成视频
   */
  @Post('generate')
  async generateVideo(
    @Headers('user-id') userId: string,
    @Body()
    body: {
      prompt: string;
      provider?: string;
      resolution?: string;
      aspectRatio?: string;
      duration?: number;
      fps?: number;
    }
  ) {
    if (!userId) {
      throw new BadRequestException('缺少用户ID');
    }

    const { prompt, provider, resolution, aspectRatio, duration, fps } = body;

    if (!prompt || prompt.trim().length === 0) {
      throw new BadRequestException('视频描述不能为空');
    }

    if (prompt.length > 1000) {
      throw new BadRequestException('视频描述不能超过1000个字符');
    }

    this.logger.log(`用户 ${userId} 请求生成视频: ${prompt.substring(0, 50)}...`);

    return await this.videosService.generateVideo(userId, prompt, {
      provider,
      resolution,
      aspectRatio,
      duration,
      fps,
    });
  }

  /**
   * 查询视频生成状态
   */
  @Get(':id/status')
  async getVideoStatus(
    @Param('id') id: string,
    @Headers('user-id') userId: string
  ) {
    if (!userId) {
      throw new BadRequestException('缺少用户ID');
    }

    return await this.videosService.getVideoStatus(id, userId);
  }

  /**
   * 获取视频生成历史
   */
  @Get('history')
  async getVideoHistory(
    @Headers('user-id') userId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('provider') provider?: string
  ) {
    if (!userId) {
      throw new BadRequestException('缺少用户ID');
    }

    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 20;

    if (pageNum < 1 || limitNum < 1 || limitNum > 100) {
      throw new BadRequestException('无效的分页参数');
    }

    return await this.videosService.getVideoHistory(userId, {
      page: pageNum,
      limit: limitNum,
      provider,
    });
  }

  /**
   * 删除视频生成记录
   */
  @Delete(':id')
  async deleteVideo(
    @Param('id') id: string,
    @Headers('user-id') userId: string
  ) {
    if (!userId) {
      throw new BadRequestException('缺少用户ID');
    }

    return await this.videosService.deleteVideo(id, userId);
  }

  /**
   * 获取支持的提供商列表
   */
  @Get('providers')
  async getSupportedProviders() {
    return {
      providers: this.videosService.getSupportedProviders(),
    };
  }

  /**
   * 获取提供商支持的参数选项
   */
  @Get('providers/:provider/options')
  async getProviderOptions(@Param('provider') provider: string) {
    try {
      return this.videosService.getProviderOptions(provider);
    } catch (error) {
      throw new BadRequestException(error.message);
    }
  }

  /**
   * 手动触发视频任务调度检查（测试用）
   */
  @Post('scheduler/check')
  async manualSchedulerCheck() {
    await this.videoTaskSchedulerService.manualCheck();
    return {
      message: '调度检查已触发',
      processingTasks: this.videoTaskSchedulerService.getProcessingTasksCount(),
    };
  }
}