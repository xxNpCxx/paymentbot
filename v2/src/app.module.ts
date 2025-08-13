import { Module } from '@nestjs/common';
import { TelegrafModule } from 'nestjs-telegraf';
import { BotUpdate } from './updates/bot.update';

@Module({
  imports: [TelegrafModule.forRoot({ token: process.env.BOT_TOKEN || '' })],
  providers: [BotUpdate],
})
export class AppModule {}
