import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { IImageGenerationStrategy, ImageGenerationResult } from './image-generation-strategy.interface';
import { GenerateImageDto } from '../dto/generate-image.dto';
import OpenAI from 'openai';
import { HttpsProxyAgent } from 'https-proxy-agent';

@Injectable()
export class OpenAIStrategy implements IImageGenerationStrategy {
  private openai: OpenAI;

  constructor() {
    const openaiConfig: any = {
      apiKey: process.env.OPENAI_API_KEY,
    };

    // 如果设置了代理，则使用代理
    const proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
    if (proxyUrl) {
      openaiConfig.httpAgent = new HttpsProxyAgent(proxyUrl);
    }

    this.openai = new OpenAI(openaiConfig);
  }

  async generateImage(
    userId: string,
    generateImageDto: GenerateImageDto,
    uploadToCos: {
      fromUrl: (url: string, userId: string, prompt: string, provider: string) => Promise<string>;
      fromBase64: (base64: string, userId: string, prompt: string, provider: string) => Promise<string>;
    }
  ): Promise<ImageGenerationResult> {
    const { prompt, size = '1024x1024', quality = 'standard', style = 'vivid' } = generateImageDto;
    
    // 调用OpenAI DALL·E 3 API
    const response = await this.openai.images.generate({
      model: 'dall-e-3',
      prompt,
      n: 1,
      size: size as '1024x1024' | '1024x1792' | '1792x1024',
      quality: quality as 'standard' | 'hd',
      style: style as 'vivid' | 'natural',
    });
    
    console.log('OpenAI API Response:', response);

    const imageData = response.data[0];
    if (!imageData.url) {
      throw new HttpException('OpenAI图片生成失败', HttpStatus.INTERNAL_SERVER_ERROR);
    }

    // 上传OpenAI图片到COS并获取URL
    const imageUrl = await uploadToCos.fromUrl(
      imageData.url,
      userId,
      prompt,
      this.getProviderName()
    );

    return {
      imageUrl,
      revisedPrompt: imageData.revised_prompt,
    };
  }

  getProviderName(): string {
    return 'openai';
  }
}