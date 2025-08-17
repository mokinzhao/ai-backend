import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { IImageGenerationStrategy, ImageGenerationResult } from './image-generation-strategy.interface';
import { GenerateImageDto } from '../dto/generate-image.dto';
import { AlibabaWanxiangService } from '../alibaba-wanxiang.service';

@Injectable()
export class AlibabaWanxiangStrategy implements IImageGenerationStrategy {
  constructor(private alibabaWanxiangService: AlibabaWanxiangService) {}

  async generateImage(
    userId: string,
    generateImageDto: GenerateImageDto,
    uploadToCos: {
      fromUrl: (url: string, userId: string, prompt: string, provider: string) => Promise<string>;
      fromBase64: (base64: string, userId: string, prompt: string, provider: string) => Promise<string>;
    }
  ): Promise<ImageGenerationResult> {
    const { prompt, size = '1024x1024' } = generateImageDto;
    
    // 解析尺寸
    const [width, height] = size.split('x').map(Number);
    
    // 调用阿里通义万相API
    const alibabaImages = await this.alibabaWanxiangService.generateImage(prompt, {
      model: 'wan2.2-t2i-plus',
      size: `${width}*${height}`,
      n: 1
    });

    if (!alibabaImages || alibabaImages.length === 0) {
      throw new HttpException('阿里通义万相图片生成失败', HttpStatus.INTERNAL_SERVER_ERROR);
    }

    // 上传阿里图片到COS并获取URL
    const imageUrl = await uploadToCos.fromUrl(
      alibabaImages[0],
      userId,
      prompt,
      this.getProviderName()
    );

    return {
      imageUrl,
      revisedPrompt: prompt, // 阿里API通常不返回修改后的提示词
    };
  }

  getProviderName(): string {
    return 'alibaba';
  }
}