import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TencentCloudCosService } from './TencentCloudCos.service';

@Module({
  imports: [ConfigModule], // 导入ConfigModule
  providers: [TencentCloudCosService],
  exports: [TencentCloudCosService],
})
export class TencentCloudCosModule {}
