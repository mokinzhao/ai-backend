import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class CosUrlOptimizer {
  constructor(private configService: ConfigService) {}

  /**
   * 生成优化的COS URL，使用映射地址
   * @param cosLocation COS返回的原始location
   * @returns 优化后的URL
   */
  generateOptimizedUrl(cosLocation: string): string {
    const mappedUrl = this.configService.get<string>('JMZYCOSURL');
    
    if (mappedUrl) {
      // 从COS Location中提取文件路径
      // cosLocation格式通常是: bucket-name.cos.region.myqcloud.com/path/to/file
      const urlParts = cosLocation.split('/');
      const filePath = urlParts.slice(1).join('/'); // 获取文件路径部分
      
      // 使用映射地址构建URL
      return `${mappedUrl}/${filePath}`;
    }
    
    // 如果没有配置映射地址，使用默认的HTTPS URL
    return `https://${cosLocation}`;
  }

  /**
   * 检查是否配置了映射地址
   * @returns 是否有映射地址配置
   */
  hasMappedUrl(): boolean {
    const mappedUrl = this.configService.get<string>('JMZYCOSURL');
    return !!mappedUrl;
  }

  /**
   * 获取映射地址
   * @returns 映射地址或null
   */
  getMappedUrl(): string | null {
    return this.configService.get<string>('JMZYCOSURL') || null;
  }
}