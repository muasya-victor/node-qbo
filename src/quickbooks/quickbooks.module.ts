import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { QuickbooksController } from './quickbooks.controller';
import { QuickbooksService } from './quickbooks.service';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'your-secret-key',
      signOptions: { expiresIn: '7d' },
    }),
  ],
  controllers: [QuickbooksController],
  providers: [QuickbooksService, PrismaService],
  exports: [QuickbooksService],
})
export class QuickbooksModule {}
