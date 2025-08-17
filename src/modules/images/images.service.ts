import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { PrismaService } from '../../common/services/prisma.service';
import { GenerateImageDto, ImageGenerationResponseDto, GetImageHistoryDto } from './dto/generate-image.dto';
import { TencentCloudCosService } from '../../common/TencentCloudCos/TencentCloudCos.service';
import { ImageGenerationStrategyFactory } from './strategies/image-generation-strategy.factory';
import { CosUrlOptimizer } from '../../common/utils/cos-url-optimizer';
import axios from 'axios';

@Injectable()
export class ImagesService {
  constructor(
    private prisma: PrismaService,
    private tencentCloudCosService: TencentCloudCosService,
    private strategyFactory: ImageGenerationStrategyFactory,
    private cosUrlOptimizer: CosUrlOptimizer,
  ) {}

  async generateImage(userId: string, generateImageDto: GenerateImageDto): Promise<ImageGenerationResponseDto> {
    try {
      const { prompt, provider = 'openai', size = '1024x1024', quality = 'standard', style = 'vivid' } = generateImageDto;

      // 获取对应的策略
      const strategy = this.strategyFactory.getStrategy(provider);

      // 创建上传到COS的回调函数
      const uploadToCos = {
        fromUrl: this.uploadImageFromUrlToCos.bind(this),
        fromBase64: this.uploadImageFromBase64ToCos.bind(this),
      };

      // 使用策略生成图片
      const result = await strategy.generateImage(userId, generateImageDto, uploadToCos);
      const { imageUrl, revisedPrompt } = result;

      // 保存到数据库
      const imageGeneration = await this.prisma.image_generations.create({
        data: {
          userId,
          provider,
          prompt,
          imageUrl,
          revisedPrompt,
          size,
          quality,
          style,
        },
      });

      return {
        id: imageGeneration.id,
        provider: imageGeneration.provider,
        prompt: imageGeneration.prompt,
        imageUrl: imageGeneration.imageUrl,
        revisedPrompt: imageGeneration.revisedPrompt,
        size: imageGeneration.size,
        quality: imageGeneration.quality,
        style: imageGeneration.style,
        createdAt: imageGeneration.createdAt,
      };
    } catch (error) {
      console.error('图片生成错误:', error);
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        error.message || '图片生成失败',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getImageHistory(userId: string, getImageHistoryDto: GetImageHistoryDto) {
    const { page = '1', limit = '20' } = getImageHistoryDto;
    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const [images, total] = await Promise.all([
      this.prisma.image_generations.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum,
      }),
      this.prisma.image_generations.count({
        where: { userId },
      }),
    ]);

    return {
      data: images,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    };
  }

  async deleteImage(userId: string, imageId: string) {
    const image = await this.prisma.image_generations.findFirst({
      where: {
        id: imageId,
        userId,
      },
    });

    if (!image) {
      throw new HttpException('图片记录不存在', HttpStatus.NOT_FOUND);
    }

    await this.prisma.image_generations.delete({
      where: { id: imageId },
    });

    return { message: '图片记录删除成功' };
  }



  /**
   * 从URL下载图片并上传到腾讯云COS
   */
  private async uploadImageFromUrlToCos(
    imageUrl: string,
    userId: string,
    prompt: string,
    provider: string
  ): Promise<string> {
    try {
      // 下载图片
      const response = await axios.get(imageUrl, {
        responseType: 'arraybuffer',
        timeout: 30000
      });
      
      const imageBuffer = Buffer.from(response.data);
      const contentType = response.headers['content-type'] || 'image/png';
      const extension = contentType.includes('jpeg') ? 'jpg' : 'png';
      
      // 生成文件名
      const timestamp = Date.now();
      const fileName = `ai-images/${provider}/${userId}/${timestamp}.${extension}`;
      
      // 上传到COS
      const cosLocation = await this.tencentCloudCosService.create(imageBuffer, fileName);
      
      // 使用优化的URL生成方法
      return this.cosUrlOptimizer.generateOptimizedUrl(cosLocation);
    } catch (error) {
      console.error('上传图片到COS失败:', error);
      throw new HttpException(
        `上传图片到COS失败: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  /**
   * 从base64数据上传图片到腾讯云COS
   */
  private async uploadImageFromBase64ToCos(
    base64Data: string,
    userId: string,
    prompt: string,
    provider: string
  ): Promise<string> {
    try {
      // 将base64转换为Buffer
      const imageBuffer = Buffer.from(base64Data, 'base64');
      
      // 生成文件名
      const timestamp = Date.now();
      const fileName = `ai-images/${provider}/${userId}/${timestamp}.png`;
      
      // 上传到COS
      const cosLocation = await this.tencentCloudCosService.create(imageBuffer, fileName);
      
      // 使用优化的URL生成方法
      return this.cosUrlOptimizer.generateOptimizedUrl(cosLocation);
    } catch (error) {
      console.error('上传base64图片到COS失败:', error);
      throw new HttpException(
        `上传base64图片到COS失败: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }
}