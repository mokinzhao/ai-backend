import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { IImageGenerationStrategy } from './image-generation-strategy.interface';
import { BaiduYigeStrategy } from './baidu-yige-strategy';
import { AlibabaWanxiangStrategy } from './alibaba-wanxiang-strategy';
import { OpenAIStrategy } from './openai-strategy';

@Injectable()
export class ImageGenerationStrategyFactory {
  private strategies: Map<string, IImageGenerationStrategy> = new Map();

  constructor(
    private baiduYigeStrategy: BaiduYigeStrategy,
    private alibabaWanxiangStrategy: AlibabaWanxiangStrategy,
    private openaiStrategy: OpenAIStrategy,
  ) {
    // 注册所有策略
    this.registerStrategy(this.baiduYigeStrategy);
    this.registerStrategy(this.alibabaWanxiangStrategy);
    this.registerStrategy(this.openaiStrategy);
  }

  /**
   * 注册策略
   * @param strategy 策略实例
   */
  private registerStrategy(strategy: IImageGenerationStrategy): void {
    this.strategies.set(strategy.getProviderName(), strategy);
  }

  /**
   * 获取策略
   * @param provider 提供商名称
   * @returns 对应的策略实例
   */
  getStrategy(provider: string): IImageGenerationStrategy {
    const strategy = this.strategies.get(provider);
    if (!strategy) {
      throw new HttpException(
        `不支持的图片生成提供商: ${provider}`,
        HttpStatus.BAD_REQUEST
      );
    }
    return strategy;
  }

  /**
   * 获取所有支持的提供商
   * @returns 提供商名称数组
   */
  getSupportedProviders(): string[] {
    return Array.from(this.strategies.keys());
  }
}