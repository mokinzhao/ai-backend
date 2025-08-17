import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AlibabaWanxiangVideoService {
  private readonly logger = new Logger(AlibabaWanxiangVideoService.name);
  private readonly httpClient: AxiosInstance;
  private readonly apiKey: string;
  private readonly baseUrl = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis';
  private readonly queryUrl = 'https://dashscope.aliyuncs.com/api/v1/tasks';

  constructor(private configService: ConfigService) {
    this.apiKey = this.configService.get<string>('ALIBABA_DASHSCOPE_API_KEY');
    
    // 配置HTTP客户端
    const proxyConfig = this.getProxyConfig();
    this.httpClient = axios.create({
      timeout: 120000, // 2分钟超时，视频生成需要更长时间
      ...proxyConfig,
    });

    this.logger.log('阿里通义万相视频生成客户端初始化完成');
    if (proxyConfig.proxy) {
      this.logger.log(`使用代理: ${proxyConfig.proxy.protocol}//${proxyConfig.proxy.host}:${proxyConfig.proxy.port}`);
    }
  }

  private getProxyConfig() {
    const httpProxy = this.configService.get<string>('HTTP_PROXY');
    const httpsProxy = this.configService.get<string>('HTTPS_PROXY');
    const proxy = httpsProxy || httpProxy;

    if (proxy) {
      const url = new URL(proxy);
      return {
        proxy: {
          protocol: url.protocol.replace(':', ''),
          host: url.hostname,
          port: parseInt(url.port),
        },
      };
    }
    return {};
  }

  /**
   * 创建视频生成任务
   */
  async createVideoTask(prompt: string, options: {
    model?: string;
    resolution?: string;
    aspectRatio?: string;
    duration?: number;
    fps?: number;
  } = {}): Promise<string> {
    const {
      model = 'wan2.2-t2v-plus', // 默认使用通义万相2.2文生视频Plus
      resolution = '624x624',
      aspectRatio = '1:1',
      duration = 6, // 默认6秒
      fps = 24
    } = options;

    try {
      const requestData = {
        model,
        input: {
          prompt: prompt
        },
        parameters: {
          size: resolution.replace('x', '*'), // 转换格式：1280x720 -> 1280*720
        }
      };

      this.logger.log(`创建阿里通义万相视频生成任务: ${JSON.stringify(requestData)}`);

      const response = await this.httpClient.post(this.baseUrl, requestData, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
          'X-DashScope-Async': 'enable'
        }
      });

      if (response.data && response.data.output && response.data.output.task_id) {
        const taskId = response.data.output.task_id;
        this.logger.log(`阿里通义万相视频任务创建成功，任务ID: ${taskId}`);
        return taskId;
      } else {
        throw new Error(`创建视频任务失败: ${JSON.stringify(response.data)}`);
      }
    } catch (error) {
      this.logger.error('阿里通义万相创建视频任务失败:', error.response?.data || error.message);
      throw new Error(`阿里通义万相创建视频任务失败: ${error.response?.data?.message || error.message}`);
    }
  }

  /**
   * 查询视频任务状态和结果
   */
  async getVideoTaskResult(taskId: string): Promise<{
    status: 'PENDING' | 'RUNNING' | 'SUCCEEDED' | 'FAILED';
    videoUrl?: string;
    duration?: number;
    error?: string;
  }> {
    try {
      const response = await this.httpClient.get(`${this.queryUrl}/${taskId}`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`
        }
      });
      
      this.logger.log(`阿里通义万相视频任务状态查询响应:`, JSON.stringify(response.data, null, 2));

      const { output } = response.data;
      
      if (output && output.task_status === 'SUCCEEDED' && output.video_url) {
        this.logger.log(`阿里通义万相视频生成成功，视频URL: ${output.video_url}`);
        return {
          status: 'SUCCEEDED',
          videoUrl: output.video_url,
          duration: 6 // 默认6秒，阿里云API暂不返回duration
        };
      } else if (output && output.task_status === 'FAILED') {
        return {
          status: 'FAILED',
          error: output.message || '视频任务执行失败'
        };
      } else {
        const currentStatus = output?.task_status || 'PENDING';
        this.logger.log(`阿里通义万相视频任务状态: ${currentStatus}`);
        return {
          status: currentStatus === 'RUNNING' ? 'RUNNING' : 'PENDING'
        };
      }
    } catch (error) {
      this.logger.error('查询阿里通义万相视频任务状态失败:', error.response?.data || error.message);
      throw new Error(`查询视频任务状态失败: ${error.response?.data?.message || error.message}`);
    }
  }

  /**
   * 生成视频（异步，不等待完成）
   */
  async generateVideoAsync(prompt: string, options: {
    model?: string;
    resolution?: string;
    aspectRatio?: string;
    duration?: number;
    fps?: number;
  } = {}): Promise<string> {
    // 只创建任务，返回任务ID，不等待完成
    return await this.createVideoTask(prompt, options);
  }

  /**
   * 生成视频（等待完成）
   */
  async generateVideo(prompt: string, options: {
    model?: string;
    resolution?: string;
    aspectRatio?: string;
    duration?: number;
    fps?: number;
    maxWaitTime?: number; // 最大等待时间（毫秒）
  } = {}): Promise<{
    videoUrl: string;
    duration: number;
  }> {
    const { maxWaitTime = 1800000, ...taskOptions } = options; // 默认最大等待30分钟
    
    // 创建任务
    const taskId = await this.createVideoTask(prompt, taskOptions);
    
    // 轮询任务状态
    const startTime = Date.now();
    const pollInterval = 10000; // 10秒轮询一次，视频生成时间较长
    
    while (Date.now() - startTime < maxWaitTime) {
      const result = await this.getVideoTaskResult(taskId);
      
      if (result.status === 'SUCCEEDED' && result.videoUrl) {
        this.logger.log(`阿里通义万相视频生成成功，视频URL: ${result.videoUrl}`);
        return {
          videoUrl: result.videoUrl,
          duration: result.duration || 6
        };
      } else if (result.status === 'FAILED') {
        throw new Error(`视频生成失败: ${result.error}`);
      }
      
      // 等待后继续轮询
      await new Promise(resolve => setTimeout(resolve, pollInterval));
    }
    
    throw new Error('视频生成超时，请稍后重试');
  }

  /**
   * 获取支持的模型列表
   */
  getSupportedModels(): string[] {
    return [
      'wan2.2-t2v-plus',   // 通义万相2.2文生视频Plus（推荐）
      'wanx2.1-t2v-turbo', // 通义万相2.1极速版
      'wanx2.1-t2v-plus',  // 通义万相2.1专业版
    ];
  }

  /**
   * 获取支持的分辨率
   */
  getSupportedResolutions(): string[] {
    return [
      '1920x1080',  // 1080p横屏
      '1080x1920',  // 1080p竖屏
      '1440x1440',  // 方形1440p
      '1632x1248',  // 横屏1632x1248
      '1248x1632',  // 竖屏1248x1632
      '832x480',    // 横屏832x480
      '480x832',    // 竖屏480x832
      '624x624'     // 方形624x624
    ];
  }

  /**
   * 获取支持的宽高比
   */
  getSupportedAspectRatios(): string[] {
    return [
      '16:9',   // 横屏
      '9:16',   // 竖屏
      '1:1'     // 方形
    ];
  }

  /**
   * 获取支持的时长范围
   */
  getSupportedDurations(): { min: number; max: number; default: number } {
    return {
      min: 3,      // 最短3秒
      max: 10,     // 最长10秒
      default: 6   // 默认6秒
    };
  }

  /**
   * 获取支持的帧率
   */
  getSupportedFps(): number[] {
    return [24, 30];
  }
}