import { Injectable } from '@nestjs/common';
import { IVideoGenerationStrategy } from './video-generation-strategy.interface';
import { AlibabaWanxiangVideoStrategy } from './alibaba-wanxiang-video-strategy';

@Injectable()
export class VideoGenerationStrategyFactory {
  private strategies = new Map<string, IVideoGenerationStrategy>();

  constructor(
    private alibabaWanxiangVideoStrategy: AlibabaWanxiangVideoStrategy,
  ) {
    // 注册策略
    this.registerStrategy(this.alibabaWanxiangVideoStrategy);
  }

  private registerStrategy(strategy: IVideoGenerationStrategy) {
    this.strategies.set(strategy.getProviderName(), strategy);
  }

  getStrategy(provider: string): IVideoGenerationStrategy {
    const strategy = this.strategies.get(provider);
    if (!strategy) {
      throw new Error(`不支持的视频生成提供商: ${provider}`);
    }
    return strategy;
  }

  getSupportedProviders(): string[] {
    return Array.from(this.strategies.keys());
  }
}