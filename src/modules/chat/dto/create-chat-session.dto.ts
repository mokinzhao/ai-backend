import { IsString, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateChatSessionDto {
  @ApiProperty({ description: '会话标题', example: '新对话' })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiProperty({ description: '用户ID', example: 'user123' })
  @IsString()
  userId: string;
}