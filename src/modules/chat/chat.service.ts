import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/services/prisma.service';
import { CreateChatSessionDto } from './dto/create-chat-session.dto';
import { SendMessageDto } from './dto/send-message.dto';
import { chat_messages_role } from '../../../generated/prisma';

@Injectable()
export class ChatService {
  constructor(private prisma: PrismaService) {}

  // 创建聊天会话
  async createSession(createSessionDto: CreateChatSessionDto) {
    return this.prisma.chat_sessions.create({
      data: {
        id: `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        title: createSessionDto.title || '新对话',
        userId: createSessionDto.userId,
        updatedAt: new Date(),
      },
      include: {
        chat_messages: {
          orderBy: { timestamp: 'asc' },
        },
      },
    });
  }

  // 获取用户的所有聊天会话
  async getUserSessions(userId: string) {
    return this.prisma.chat_sessions.findMany({
      where: { userId },
      include: {
        chat_messages: {
          orderBy: { timestamp: 'asc' }, // 按时间升序排列，保持消息的正确顺序
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  // 获取聊天会话详情
  async getSession(sessionId: string) {
    const session = await this.prisma.chat_sessions.findUnique({
      where: { id: sessionId },
      include: {
        chat_messages: {
          orderBy: { timestamp: 'asc' },
        },
        users: true,
      },
    });

    if (!session) {
      throw new NotFoundException('聊天会话不存在');
    }

    return session;
  }

  // 发送消息
  async sendMessage(sendMessageDto: SendMessageDto) {
    const { sessionId, content, role, model } = sendMessageDto;

    // 验证会话是否存在
    const session = await this.prisma.chat_sessions.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      throw new NotFoundException('聊天会话不存在');
    }

    // 保存用户消息
    const userMessage = await this.prisma.chat_messages.create({
      data: {
        id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        sessionId,
        role: role || chat_messages_role.USER,
        content,
        model: model || 'user-input',
      },
    });

    // 更新会话的最后更新时间
    await this.prisma.chat_sessions.update({
      where: { id: sessionId },
      data: { updatedAt: new Date() },
    });

    return userMessage;
  }

  // 保存AI回复
  async saveAIResponse(sessionId: string, content: string, model?: string, tokenUsage?: number) {
    const aiMessage = await this.prisma.chat_messages.create({
      data: {
        id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        sessionId,
        role: chat_messages_role.ASSISTANT,
        content,
        model: model || 'deepseek-chat',
        tokenUsage: tokenUsage || 0,
      },
    });

    // 更新会话的最后更新时间
    await this.prisma.chat_sessions.update({
      where: { id: sessionId },
      data: { updatedAt: new Date() },
    });

    return aiMessage;
  }

  // 删除聊天会话
  async deleteSession(sessionId: string) {
    const session = await this.prisma.chat_sessions.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      throw new NotFoundException('聊天会话不存在');
    }

    return this.prisma.chat_sessions.delete({
      where: { id: sessionId },
    });
  }

  // 更新会话标题
  async updateSessionTitle(sessionId: string, title: string) {
    const session = await this.prisma.chat_sessions.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      throw new NotFoundException('聊天会话不存在');
    }

    return this.prisma.chat_sessions.update({
      where: { id: sessionId },
      data: { title },
    });
  }
}