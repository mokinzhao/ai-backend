import { Injectable, BadRequestException } from '@nestjs/common';
import { IVideoGenerationStrategy } from './video-generation-strategy.interface';
import { AlibabaWanxiangVideoService } from '../alibaba-wanxiang-video.service';

@Injectable()
export class AlibabaWanxiangVideoStrategy implements IVideoGenerationStrategy {
  constructor(private alibabaWanxiangVideoService: AlibabaWanxiangVideoService) {}

  async generateVideo(
    prompt: string,
    videoOptions: {
      resolution?: string;
      aspectRatio?: string;
      duration?: number;
      fps?: number;
    },
    userOptions?: {
      userId: string;
    }
  ): Promise<{
    taskId: string;
    videoUrl?: string;
    duration?: number;
  }> {
    const { resolution = '1280x720', aspectRatio = '16:9', duration = 6, fps = 24 } = videoOptions;

    // 验证参数
    const supportedResolutions = this.alibabaWanxiangVideoService.getSupportedResolutions();
    if (!supportedResolutions.includes(resolution)) {
      throw new BadRequestException(`不支持的分辨率: ${resolution}`);
    }

    const supportedAspectRatios = this.alibabaWanxiangVideoService.getSupportedAspectRatios();
    if (!supportedAspectRatios.includes(aspectRatio)) {
      throw new BadRequestException(`不支持的宽高比: ${aspectRatio}`);
    }

    const durationRange = this.alibabaWanxiangVideoService.getSupportedDurations();
    if (duration < durationRange.min || duration > durationRange.max) {
      throw new BadRequestException(
        `视频时长必须在 ${durationRange.min}-${durationRange.max} 秒之间`
      );
    }

    const supportedFps = this.alibabaWanxiangVideoService.getSupportedFps();
    if (!supportedFps.includes(fps)) {
      throw new BadRequestException(`不支持的帧率: ${fps}`);
    }

    // 异步生成视频，返回任务ID
    const taskId = await this.alibabaWanxiangVideoService.generateVideoAsync(prompt, {
      resolution,
      aspectRatio,
      duration,
      fps
    });

    return {
      taskId,
      duration
    };
  }

  getProviderName(): string {
    return 'alibaba';
  }
}