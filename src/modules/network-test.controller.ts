import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import * as https from 'https';
import * as http from 'http';

@ApiTags('网络测试')
@Controller('network-test')
export class NetworkTestController {

  @Get('google')
  @ApiOperation({ summary: '测试访问Google' })
  @ApiResponse({ status: 200, description: '网络连接测试结果' })
  async testGoogle() {
    try {
      const result = await this.makeHttpRequest('https://www.google.com');
      return {
        success: true,
        message: '成功访问Google',
        statusCode: result.statusCode,
        headers: result.headers,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        success: false,
        message: '访问Google失败',
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  @Get('baidu')
  @ApiOperation({ summary: '测试访问百度' })
  @ApiResponse({ status: 200, description: '网络连接测试结果' })
  async testBaidu() {
    try {
      const result = await this.makeHttpRequest('https://www.baidu.com');
      return {
        success: true,
        message: '成功访问百度',
        statusCode: result.statusCode,
        headers: result.headers,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        success: false,
        message: '访问百度失败',
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  @Get('openai')
  @ApiOperation({ summary: '测试访问OpenAI API' })
  @ApiResponse({ status: 200, description: 'OpenAI API连接测试结果' })
  async testOpenAI() {
    try {
      const result = await this.makeHttpRequest('https://api.openai.com/v1/models');
      return {
        success: true,
        message: '成功访问OpenAI API',
        statusCode: result.statusCode,
        headers: result.headers,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        success: false,
        message: '访问OpenAI API失败',
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  @Get('proxy-info')
  @ApiOperation({ summary: '查看代理配置信息' })
  @ApiResponse({ status: 200, description: '代理配置信息' })
  async getProxyInfo() {
    return {
      HTTP_PROXY: process.env.HTTP_PROXY || '未设置',
      HTTPS_PROXY: process.env.HTTPS_PROXY || '未设置',
      NO_PROXY: process.env.NO_PROXY || '未设置',
      timestamp: new Date().toISOString()
    };
  }

  private makeHttpRequest(url: string): Promise<{ statusCode: number; headers: any }> {
    return new Promise((resolve, reject) => {
      const urlObj = new URL(url);
      const isHttps = urlObj.protocol === 'https:';
      const client = isHttps ? https : http;
      
      const options = {
        hostname: urlObj.hostname,
        port: urlObj.port || (isHttps ? 443 : 80),
        path: urlObj.pathname + urlObj.search,
        method: 'GET',
        timeout: 10000, // 10秒超时
        headers: {
          'User-Agent': 'NestJS-Network-Test/1.0'
        }
      };

      const req = client.request(options, (res) => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers
        });
      });

      req.on('error', (error) => {
        reject(error);
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error('请求超时'));
      });

      req.end();
    });
  }
}