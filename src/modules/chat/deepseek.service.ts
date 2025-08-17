import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface DeepseekMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface DeepseekResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: {
    index: number;
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }[];
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

interface DeepseekStreamResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: {
    index: number;
    delta: {
      role?: string;
      content?: string;
    };
    finish_reason: string | null;
  }[];
}

@Injectable()
export class DeepseekService {
  private readonly apiKey: string;
  private readonly apiUrl: string;

  constructor(private configService: ConfigService) {
    this.apiKey = this.configService.get<string>('DEEPSEEK_API_KEY');
    this.apiUrl = this.configService.get<string>('DEEPSEEK_API_URL');
  }

  async chat(messages: DeepseekMessage[], model = 'deepseek-chat'): Promise<{
    content: string;
    tokenUsage: number;
  }> {
    if (!this.apiKey || this.apiKey === 'your_deepseek_api_key_here') {
      throw new HttpException(
        '请配置有效的 DEEPSEEK_API_KEY',
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.7,
          max_tokens: 2048,
          stream: false,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new HttpException(
          `Deepseek API 错误: ${response.status} - ${errorText}`,
          HttpStatus.BAD_REQUEST,
        );
      }

      const data: DeepseekResponse = await response.json();
      
      if (!data.choices || data.choices.length === 0) {
        throw new HttpException(
          'Deepseek API 返回数据格式错误',
          HttpStatus.INTERNAL_SERVER_ERROR,
        );
      }

      return {
      content: data.choices[0].message.content,
      tokenUsage: data.usage.total_tokens,
    };
  } catch (error) {
    if (error instanceof HttpException) {
      throw error;
    }
    
    throw new HttpException(
      `调用 Deepseek API 失败: ${error.message}`,
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}

// 流式聊天方法
async chatStream(messages: DeepseekMessage[], model = 'deepseek-chat'): Promise<ReadableStream> {
  if (!this.apiKey || this.apiKey === 'your_deepseek_api_key_here') {
    throw new HttpException(
      '请配置有效的 DEEPSEEK_API_KEY',
      HttpStatus.BAD_REQUEST,
    );
  }

  try {
    const response = await fetch(this.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.7,
        max_tokens: 2048,
        stream: true,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new HttpException(
        `Deepseek API 错误: ${response.status} - ${errorText}`,
        HttpStatus.BAD_REQUEST,
      );
    }

    return response.body;
  } catch (error) {
    if (error instanceof HttpException) {
      throw error;
    }
    
    throw new HttpException(
      `调用 Deepseek API 失败: ${error.message}`,
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}

// 将数据库消息格式转换为 Deepseek API 格式
convertToDeepseekMessages(messages: any[]): DeepseekMessage[] {
  return messages.map(msg => ({
    role: msg.role.toLowerCase() as 'user' | 'assistant' | 'system',
    content: msg.content,
  }));
}
}