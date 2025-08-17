export interface IVideoGenerationStrategy {
  /**
   * 生成视频
   */
  generateVideo(
    prompt: string,
    videoOptions: {
      resolution?: string;
      aspectRatio?: string;
      duration?: number;
      fps?: number;
    },
    userOptions?: {
      userId: string;
    }
  ): Promise<{
    taskId: string;
    videoUrl?: string;
    duration?: number;
  }>;

  /**
   * 获取提供商名称
   */
  getProviderName(): string;
}