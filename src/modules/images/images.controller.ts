import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Query,
  Headers,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { SkipTimeout } from '../../common/decorators/skip-timeout.decorator';
import { ImagesService } from './images.service';
import {
  GenerateImageDto,
  ImageGenerationResponseDto,
  GetImageHistoryDto,
} from './dto/generate-image.dto';

@Controller('images')
export class ImagesController {
  constructor(private readonly imagesService: ImagesService) {}

  @Post('generate')
  @SkipTimeout()
  async generateImage(
    @Headers('user-id') userId: string,
    @Body() generateImageDto: GenerateImageDto,
  ): Promise<ImageGenerationResponseDto> {
    if (!userId) {
      throw new HttpException('用户ID不能为空', HttpStatus.BAD_REQUEST);
    }

    return this.imagesService.generateImage(userId, generateImageDto);
  }

  @Get('history')
  async getImageHistory(
    @Headers('user-id') userId: string,
    @Query() getImageHistoryDto: GetImageHistoryDto,
  ) {
    if (!userId) {
      throw new HttpException('用户ID不能为空', HttpStatus.BAD_REQUEST);
    }

    return this.imagesService.getImageHistory(userId, getImageHistoryDto);
  }

  @Delete(':id')
  async deleteImage(
    @Headers('user-id') userId: string,
    @Param('id') imageId: string,
  ) {
    if (!userId) {
      throw new HttpException('用户ID不能为空', HttpStatus.BAD_REQUEST);
    }

    return this.imagesService.deleteImage(userId, imageId);
  }
}