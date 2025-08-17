import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { IImageGenerationStrategy, ImageGenerationResult } from './image-generation-strategy.interface';
import { GenerateImageDto } from '../dto/generate-image.dto';
import { BaiduYigeService } from '../baidu-yige.service';

@Injectable()
export class BaiduYigeStrategy implements IImageGenerationStrategy {
  constructor(private baiduYigeService: BaiduYigeService) {}

  async generateImage(
    userId: string,
    generateImageDto: GenerateImageDto,
    uploadToCos: {
      fromUrl: (url: string, userId: string, prompt: string, provider: string) => Promise<string>;
      fromBase64: (base64: string, userId: string, prompt: string, provider: string) => Promise<string>;
    }
  ): Promise<ImageGenerationResult> {
    const { prompt, size = '1024x1024', style = 'vivid' } = generateImageDto;
    
    // 解析尺寸
    const [width, height] = size.split('x').map(Number);
    
    // 调用百度一格API
    const baiduResponse = await this.baiduYigeService.generateImage({
      prompt,
      width,
      height,
      style: style === 'vivid' ? '写实风格' : style,
    });

    if (!baiduResponse.data || baiduResponse.data.length === 0) {
      throw new HttpException('百度文心一格图片生成失败', HttpStatus.INTERNAL_SERVER_ERROR);
    }

    // 上传base64图片到COS并获取URL
    const imageUrl = await uploadToCos.fromBase64(
      baiduResponse.data[0].b64_image,
      userId,
      prompt,
      this.getProviderName()
    );

    return {
      imageUrl,
      revisedPrompt: prompt, // 百度API通常不返回修改后的提示词
    };
  }

  getProviderName(): string {
    return 'baidu';
  }
}