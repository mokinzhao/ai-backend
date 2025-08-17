import { IsString, IsNotEmpty, IsEnum, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { chat_messages_role } from '../../../../generated/prisma';

export class SendMessageDto {
  @ApiProperty({ description: '会话ID', example: 'session123' })
  @IsString()
  sessionId: string;

  @ApiProperty({ description: '消息内容', example: '你好，请介绍一下自己' })
  @IsString()
  content: string;

  @ApiProperty({ 
    description: '消息角色', 
    enum: chat_messages_role, 
    example: chat_messages_role.USER 
  })
  @IsEnum(chat_messages_role)
  @IsOptional()
  role?: chat_messages_role = chat_messages_role.USER;

  @ApiProperty({ description: 'AI模型名称', example: 'deepseek-chat', required: false })
  @IsString()
  @IsOptional()
  model?: string;
}