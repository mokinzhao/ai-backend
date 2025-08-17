import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { VideosController } from './videos.controller';
import { VideosService } from './videos.service';
import { PrismaService } from '../../common/services/prisma.service';
import { TencentCloudCosService } from '../../common/TencentCloudCos/TencentCloudCos.service';
import { AlibabaWanxiangVideoService } from './alibaba-wanxiang-video.service';
import { VideoGenerationStrategyFactory } from './strategies/video-generation-strategy.factory';
import { AlibabaWanxiangVideoStrategy } from './strategies/alibaba-wanxiang-video-strategy';
import { VideoTaskSchedulerService } from './video-task-scheduler.service';
import { CosUrlOptimizer } from '../../common/utils/cos-url-optimizer';

@Module({
  imports: [ConfigModule, ScheduleModule.forRoot()],
  controllers: [VideosController],
  providers: [
    VideosService,
    PrismaService,
    TencentCloudCosService,
    AlibabaWanxiangVideoService,
    VideoTaskSchedulerService,
    VideoGenerationStrategyFactory,
    AlibabaWanxiangVideoStrategy,
    CosUrlOptimizer,
  ],
  exports: [
    VideosService,
    AlibabaWanxiangVideoService,
  ],
})
export class VideosModule {}