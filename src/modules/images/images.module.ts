import { Module } from '@nestjs/common';
import { ImagesController } from './images.controller';
import { ImagesService } from './images.service';
import { BaiduYigeService } from './baidu-yige.service';
import { AlibabaWanxiangService } from './alibaba-wanxiang.service';
import { PrismaService } from '../../common/services/prisma.service';
import { TencentCloudCosService } from '../../common/TencentCloudCos/TencentCloudCos.service';
import { ImageGenerationStrategyFactory } from './strategies/image-generation-strategy.factory';
import { BaiduYigeStrategy } from './strategies/baidu-yige-strategy';
import { AlibabaWanxiangStrategy } from './strategies/alibaba-wanxiang-strategy';
import { OpenAIStrategy } from './strategies/openai-strategy';
import { CosUrlOptimizer } from '../../common/utils/cos-url-optimizer';

@Module({
  controllers: [ImagesController],
  providers: [
    ImagesService,
    BaiduYigeService,
    AlibabaWanxiangService,
    PrismaService,
    TencentCloudCosService,
    ImageGenerationStrategyFactory,
    BaiduYigeStrategy,
    AlibabaWanxiangStrategy,
    OpenAIStrategy,
    CosUrlOptimizer,
  ],
  exports: [ImagesService],
})
export class ImagesModule {}