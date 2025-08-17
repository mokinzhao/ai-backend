import { GenerateImageDto } from '../dto/generate-image.dto';

export interface ImageGenerationResult {
  imageUrl: string;
  revisedPrompt?: string;
}

export interface IImageGenerationStrategy {
  /**
   * 生成图片
   * @param userId 用户ID
   * @param generateImageDto 图片生成参数
   * @param uploadToCos 上传到COS的回调函数
   * @returns 图片生成结果
   */
  generateImage(
    userId: string,
    generateImageDto: GenerateImageDto,
    uploadToCos: {
      fromUrl: (url: string, userId: string, prompt: string, provider: string) => Promise<string>;
      fromBase64: (base64: string, userId: string, prompt: string, provider: string) => Promise<string>;
    }
  ): Promise<ImageGenerationResult>;

  /**
   * 获取策略支持的提供商名称
   */
  getProviderName(): string;
}