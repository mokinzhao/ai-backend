import { ConsoleLogger, Injectable, Logger } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import { ConfigService } from '@nestjs/config';
import { CLIENT_RENEG_LIMIT } from 'tls';

@Injectable()
export class AlibabaWanxiangService {
  private readonly logger = new Logger(AlibabaWanxiangService.name);
  private readonly httpClient: AxiosInstance;
  private readonly apiKey: string;
  private readonly baseUrl = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis';
  private readonly queryUrl = 'https://dashscope.aliyuncs.com/api/v1/tasks';

  constructor(private configService: ConfigService) {
    this.apiKey = this.configService.get<string>('ALIBABA_DASHSCOPE_API_KEY');
    
    // 配置HTTP客户端
    const proxyConfig = this.getProxyConfig();
    this.httpClient = axios.create({
      timeout: 60000, // 60秒超时
      ...proxyConfig,
    });

    this.logger.log('阿里通义万相客户端初始化完成');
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
   * 创建图片生成任务
   */
  async createImageTask(prompt: string, options: {
    model?: string;
    size?: string;
    n?: number;
    negative_prompt?: string;
  } = {}): Promise<string> {
    const {
      model = 'wan2.2-t2i-plus', // 默认使用2.2专业版
      size = '1024*1024',
      n = 1,
      negative_prompt
    } = options;

    try {
      const requestData = {
        model,
        input: {
          prompt,
          ...(negative_prompt && { negative_prompt })
        },
        parameters: {
          size,
          n
        }
      };

      this.logger.log(`创建阿里通义万相图片生成任务: ${JSON.stringify(requestData)}`);

      const response = await this.httpClient.post(this.baseUrl, requestData, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
          'X-DashScope-Async': 'enable'
        }
      });

      if (response.data && response.data.output && response.data.output.task_id) {
        const taskId = response.data.output.task_id;
        this.logger.log(`阿里通义万相任务创建成功，任务ID: ${taskId}`);
        return taskId;
      } else {
        throw new Error(`创建任务失败: ${JSON.stringify(response.data)}`);
      }
    } catch (error) {
      this.logger.error('阿里通义万相创建任务失败:', error.response?.data || error.message);
      throw new Error(`阿里通义万相创建任务失败: ${error.response?.data?.message || error.message}`);
    }
  }

  /**
   * 查询任务状态和结果
   */
  async getTaskResult(taskId: string): Promise<{
    status: 'PENDING' | 'RUNNING' | 'SUCCEEDED' | 'FAILED';
    images?: string[];
    error?: string;
  }> {
    try {
      const response = await this.httpClient.get(`${this.queryUrl}/${taskId}`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`
        }
      });
      
      this.logger.log(`阿里通义万相任务状态查询响应:`, JSON.stringify(response.data, null, 2));

      const { output } = response.data;
      
      if (output && output.task_status === 'SUCCEEDED' && output.results) {
        const images = output.results.map((result: any) => result.url);
        this.logger.log(`阿里通义万相图片生成成功，获取到 ${images.length} 张图片`);
        return {
          status: 'SUCCEEDED',
          images
        };
      } else if (output && output.task_status === 'FAILED') {
        return {
          status: 'FAILED',
          error: output.message || '任务执行失败'
        };
      } else {
        const currentStatus = output?.task_status || 'PENDING';
        this.logger.log(`阿里通义万相任务状态: ${currentStatus}`);
        return {
          status: currentStatus === 'RUNNING' ? 'RUNNING' : 'PENDING'
        };
      }
    } catch (error) {
      this.logger.error('查询阿里通义万相任务状态失败:', error.response?.data || error.message);
      throw new Error(`查询任务状态失败: ${error.response?.data?.message || error.message}`);
    }
  }

  /**
   * 生成图片（等待完成）
   */
  async generateImage(prompt: string, options: {
    model?: string;
    size?: string;
    n?: number;
    negative_prompt?: string;
    maxWaitTime?: number; // 最大等待时间（毫秒）
  } = {}): Promise<string[]> {
    const { maxWaitTime = 600000, ...taskOptions } = options; // 默认最大等待10分钟
    
    // 创建任务
    const taskId = await this.createImageTask(prompt, taskOptions);
    
    // 轮询任务状态
    const startTime = Date.now();
    const pollInterval = 3000; // 3秒轮询一次
    
    while (Date.now() - startTime < maxWaitTime) {
      const result = await this.getTaskResult(taskId);
      
      if (result.status === 'SUCCEEDED' && result.images) {
        this.logger.log(`阿里通义万相图片生成成功，生成了 ${result.images.length} 张图片`);
        return result.images;
      } else if (result.status === 'FAILED') {
        throw new Error(`图片生成失败: ${result.error}`);
      }
      
      // 等待后继续轮询
      await new Promise(resolve => setTimeout(resolve, pollInterval));
    }
    
    throw new Error('图片生成超时，请稍后重试');
  }

  /**
   * 获取支持的模型列表
   */
  getSupportedModels(): string[] {
    return [
      'wan2.2-t2i-plus',    // 万相2.2专业版（推荐）
      'wan2.2-t2i-flash',   // 万相2.2极速版
      'wanx2.1-t2i-plus',   // 万相2.1专业版
      'wanx2.1-t2i-turbo',  // 万相2.1极速版
      'wanx2.0-t2i-turbo'   // 万相2.0极速版
    ];
  }

  /**
   * 获取支持的图片尺寸
   */
  getSupportedSizes(): string[] {
    return [
      '512*512',
      '768*768', 
      '1024*1024',
      '1280*720',
      '720*1280',
      '1440*1024',
      '1024*1440'
    ];
  }
}