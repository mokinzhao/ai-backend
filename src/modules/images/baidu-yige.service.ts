import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import { HttpsProxyAgent } from 'https-proxy-agent';

export interface BaiduYigeImageRequest {
  prompt: string;
  width?: number;
  height?: number;
  image_num?: number;
  style?: string;
}

export interface BaiduYigeImageResponse {
  log_id: string;
  created: number;
  data: {
    object: string;
    b64_image: string;
  }[];
}

@Injectable()
export class BaiduYigeService {
  private httpClient: AxiosInstance;
  private accessToken: string | null = null;
  private tokenExpireTime: number = 0;

  constructor() {
    const axiosConfig: any = {
      timeout: 60000,
    };

    // 如果设置了代理，则配置代理
    if (process.env.HTTPS_PROXY || process.env.HTTP_PROXY) {
      const proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
      console.log('百度文心一格客户端使用代理:', proxyUrl);
      axiosConfig.httpsAgent = new HttpsProxyAgent(proxyUrl);
      axiosConfig.httpAgent = new HttpsProxyAgent(proxyUrl);
    }

    this.httpClient = axios.create(axiosConfig);
  }

  /**
   * 获取百度API访问令牌
   */
  private async getAccessToken(): Promise<string> {
    const now = Date.now();
    
    // 如果token还没过期，直接返回
    if (this.accessToken && now < this.tokenExpireTime) {
      return this.accessToken;
    }

    const apiKey = process.env.BAIDU_API_KEY;
    const secretKey = process.env.BAIDU_SECRET_KEY;

    if (!apiKey || !secretKey) {
      throw new HttpException('百度API密钥未配置', HttpStatus.INTERNAL_SERVER_ERROR);
    }

    try {
      const response = await this.httpClient.post(
        `https://aip.baidubce.com/oauth/2.0/token?grant_type=client_credentials&client_id=${apiKey}&client_secret=${secretKey}`
      );

      if (response.data.access_token) {
        this.accessToken = response.data.access_token;
        // 设置过期时间（提前5分钟刷新）
        this.tokenExpireTime = now + (response.data.expires_in - 300) * 1000;
        return this.accessToken;
      } else {
        throw new Error('获取访问令牌失败');
      }
    } catch (error) {
      console.error('获取百度访问令牌失败:', error);
      throw new HttpException('获取百度访问令牌失败', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * 生成图片
   */
  async generateImage(request: BaiduYigeImageRequest): Promise<BaiduYigeImageResponse> {
    try {
      const accessToken = await this.getAccessToken();
      
      const requestData = {
        prompt: request.prompt,
        width: request.width || 1024,
        height: request.height || 1024,
        image_num: request.image_num || 1,
        style: request.style || '写实风格',
      };

      console.log('百度文心一格请求参数:', requestData);

      const response = await this.httpClient.post(
        `https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/text2image/sd_xl?access_token=${accessToken}`,
        requestData,
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      console.log('百度文心一格响应:', response.data);

      if (response.data.error_code) {
        throw new Error(`百度API错误: ${response.data.error_msg}`);
      }

      return response.data;
    } catch (error) {
      console.error('百度文心一格图片生成失败:', error);
      if (error.response?.data) {
        console.error('百度API错误详情:', error.response.data);
      }
      throw new HttpException(
        `百度文心一格图片生成失败: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  /**
   * 将base64图片保存为文件URL（这里简化处理，实际项目中可能需要上传到云存储）
   */
  async saveBase64Image(base64Data: string, userId: string, prompt: string): Promise<string> {
    // 这里简化处理，直接返回data URL
    // 在实际项目中，你可能需要：
    // 1. 将base64数据保存到本地文件系统
    // 2. 或者上传到云存储服务（如阿里云OSS、腾讯云COS等）
    // 3. 返回可访问的URL
    
    const dataUrl = `data:image/png;base64,${base64Data}`;
    return dataUrl;
  }
}