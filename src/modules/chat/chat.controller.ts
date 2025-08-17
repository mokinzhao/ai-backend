import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  Put,
  Query,
  Res,
  UseInterceptors,
} from '@nestjs/common';
import { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { SkipTimeout } from '../../common/decorators/skip-timeout.decorator';
import { SkipResponseWrapper } from '../../common/decorators/skip-response-wrapper.decorator';
import { ChatService } from './chat.service';
import { DeepseekService } from './deepseek.service';
import { CreateChatSessionDto } from './dto/create-chat-session.dto';
import { SendMessageDto } from './dto/send-message.dto';

@ApiTags('聊天')
@Controller('chat')
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly deepseekService: DeepseekService,
  ) {}

  @Post('sessions')
  @ApiOperation({ summary: '创建聊天会话' })
  @ApiResponse({ status: 201, description: '会话创建成功' })
  async createSession(@Body() createSessionDto: CreateChatSessionDto) {
    const session = await this.chatService.createSession(createSessionDto);
    
    // 转换数据格式以匹配前端期望
    const transformedSession = {
      ...session,
      messages: session.chat_messages.map(msg => ({
        id: msg.id,
        role: msg.role,
        content: msg.content,
        timestamp: msg.timestamp.toISOString(),
      })),
    };
    
    // 移除原始的 chat_messages 字段
    delete transformedSession.chat_messages;
    
    return {
      success: true,
      data: transformedSession,
    };
  }

  @Get('sessions')
  @ApiOperation({ summary: '获取用户的聊天会话列表' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getUserSessions(@Query('userId') userId: string) {
    const sessions = await this.chatService.getUserSessions(userId);
    
    // 转换数据格式以匹配前端期望
    const transformedSessions = sessions.map(session => ({
      ...session,
      messages: session.chat_messages.map(msg => ({
        id: msg.id,
        role: msg.role,
        content: msg.content,
        timestamp: msg.timestamp.toISOString(),
      })),
    }));
    
    // 移除原始的 chat_messages 字段
    transformedSessions.forEach(session => {
      delete session.chat_messages;
    });
    
    return {
      success: true,
      data: transformedSessions,
    };
  }

  @Get('sessions/:id')
  @ApiOperation({ summary: '获取聊天会话详情' })
  @ApiParam({ name: 'id', description: '会话ID' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getSession(@Param('id') id: string) {
    const session = await this.chatService.getSession(id);
    
    // 转换数据格式以匹配前端期望
    const transformedSession = {
      ...session,
      messages: session.chat_messages.map(msg => ({
        id: msg.id,
        role: msg.role, // 枚举值会自动转换为字符串
        content: msg.content,
        timestamp: msg.timestamp.toISOString(),
      })),
    };
    
    // 移除原始的 chat_messages 字段
    delete transformedSession.chat_messages;
    
    return {
      success: true,
      data: transformedSession,
    };
  }

  @Post('messages')
  @ApiOperation({ summary: '发送消息' })
  @ApiResponse({ status: 201, description: '消息发送成功' })
  async sendMessage(@Body() sendMessageDto: SendMessageDto) {
    // 保存用户消息
    const userMessage = await this.chatService.sendMessage(sendMessageDto);

    // 获取会话历史消息用于AI对话
    const session = await this.chatService.getSession(sendMessageDto.sessionId);
    const messages = this.deepseekService.convertToDeepseekMessages(session.chat_messages);

    try {
      // 调用 Deepseek API
      const aiResponse = await this.deepseekService.chat(messages, sendMessageDto.model);

      // 保存AI回复
      const aiMessage = await this.chatService.saveAIResponse(
        sendMessageDto.sessionId,
        aiResponse.content,
        sendMessageDto.model || 'deepseek-chat',
        aiResponse.tokenUsage,
      );

      return {
        userMessage,
        aiMessage,
      };
    } catch (error) {
      // 如果AI调用失败，仍然返回用户消息
      return {
        userMessage,
        error: error.message,
      };
    }
  }

  @Post('messages/stream')
  @SkipTimeout()
  @ApiOperation({ summary: '发送消息（流式响应）' })
  @ApiResponse({ status: 201, description: '消息发送成功' })
  async sendMessageStream(
    @Body() sendMessageDto: SendMessageDto,
    @Res({ passthrough: false }) res: Response,
  ) {
    // 设置SSE响应头
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Cache-Control, Content-Type');
    res.setHeader('X-Accel-Buffering', 'no'); // 禁用nginx缓冲

    let isResponseEnded = false;

    const endResponse = (data?: string) => {
      if (!isResponseEnded) {
        isResponseEnded = true;
        if (data) {
          res.write(data);
        }
        res.write(`data: [DONE]\n\n`);
        res.end();
      }
    };

    try {
      // 保存用户消息
      const userMessage = await this.chatService.sendMessage(sendMessageDto);
      
      // 发送用户消息数据
      res.write(`data: ${JSON.stringify({ type: 'user_message', data: userMessage })}\n\n`);

      // 获取会话历史消息用于AI对话
      const session = await this.chatService.getSession(sendMessageDto.sessionId);
      const messages = this.deepseekService.convertToDeepseekMessages(session.chat_messages);

      // 调用流式API
      const stream = await this.deepseekService.chatStream(messages, sendMessageDto.model);
      const reader = stream.getReader();
      const decoder = new TextDecoder();
      
      let aiContent = '';
      let buffer = '';
      
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6);
              if (data === '[DONE]') {
                break;
              }
              
              try {
                const parsed = JSON.parse(data);
                const content = parsed.choices?.[0]?.delta?.content;
                if (content) {
                  aiContent += content;
                  if (!isResponseEnded) {
                    // 逐字符发送，实现真正的流式响应
                    for (let i = 0; i < content.length; i++) {
                      const char = content[i];
                      res.write(`data: ${JSON.stringify({ type: 'ai_chunk', data: char })}\n\n`);
                    }
                  }
                }
              } catch (e) {
                // 忽略解析错误
              }
            }
          }
        }
        
        // 保存完整的AI回复
        if (aiContent && !isResponseEnded) {
          const aiMessage = await this.chatService.saveAIResponse(
            sendMessageDto.sessionId,
            aiContent,
            sendMessageDto.model || 'deepseek-chat',
            0, // 流式响应暂时无法获取token使用量
          );
          res.write(`data: ${JSON.stringify({ type: 'ai_message_complete', data: aiMessage })}\n\n`);
        }
        
      } finally {
        reader.releaseLock();
      }
      
    } catch (error) {
      if (!isResponseEnded) {
        res.write(`data: ${JSON.stringify({ type: 'error', data: error.message })}\n\n`);
      }
    }
    
    endResponse();
  }

  @Put('sessions/:id/title')
  @ApiOperation({ summary: '更新会话标题' })
  @ApiParam({ name: 'id', description: '会话ID' })
  @ApiResponse({ status: 200, description: '更新成功' })
  async updateSessionTitle(
    @Param('id') id: string,
    @Body('title') title: string,
  ) {
    return this.chatService.updateSessionTitle(id, title);
  }

  @Delete('sessions/:id')
  @ApiOperation({ summary: '删除聊天会话' })
  @ApiParam({ name: 'id', description: '会话ID' })
  @ApiResponse({ status: 200, description: '删除成功' })
  async deleteSession(@Param('id') id: string) {
    return this.chatService.deleteSession(id);
  }

  @Get('models')
  @SkipResponseWrapper()
  @ApiOperation({ summary: '获取可用的大模型列表' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getAvailableModels() {
    return {
      success: true,
      data: [
        {
          id: 'deepseek-chat',
          name: 'DeepSeek Chat',
          description: 'DeepSeek 对话模型',
          provider: 'deepseek',
          isDefault: true
        }
      ]
    };
  }
}