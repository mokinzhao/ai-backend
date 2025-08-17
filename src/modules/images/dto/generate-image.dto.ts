import { IsString, IsOptional, IsIn } from 'class-validator';

export class GenerateImageDto {
  @IsString()
  prompt: string;

  @IsOptional()
  @IsIn(['openai', 'baidu', 'alibaba'])
  provider?: string = 'openai';

  @IsOptional()
  @IsIn(['512x512', '768x768', '1024x1024', '1024x1792', '1792x1024', '1280x720', '720x1280', '1440x1024', '1024x1440'])
  size?: string = '1024x1024';

  @IsOptional()
  @IsIn(['standard', 'hd'])
  quality?: string = 'standard';

  @IsOptional()
  @IsIn(['vivid', 'natural', 'realistic', 'cartoon', 'watercolor', 'sketch', 'oil_painting', '写实风格', '卡通风格', '水彩风格', '素描风格', '油画风格'])
  style?: string = 'vivid';
}

export class ImageGenerationResponseDto {
  id: string;
  provider: string;
  prompt: string;
  imageUrl: string;
  revisedPrompt?: string;
  size: string;
  quality: string;
  style: string;
  createdAt: Date;
}

export class GetImageHistoryDto {
  @IsOptional()
  @IsString()
  page?: string = '1';

  @IsOptional()
  @IsString()
  limit?: string = '20';
}