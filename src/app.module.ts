import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersModule } from './modules/users/users.module';
import { ChatModule } from './modules/chat/chat.module';
import { ImagesModule } from './modules/images/images.module';
import { VideosModule } from './modules/videos/videos.module';
import { NetworkTestController } from './modules/network-test.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    UsersModule,
    ChatModule,
    ImagesModule,
    VideosModule,
  ],
  controllers: [AppController, NetworkTestController],
  providers: [AppService],
})
export class AppModule {}