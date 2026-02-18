import { Controller, Get, Query, Res, Req } from '@nestjs/common';
import { QuickbooksService } from './quickbooks.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import type { Response, Request } from 'express';

@Controller('auth/quickbooks')
export class QuickbooksController {
  constructor(
    private qbService: QuickbooksService,
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  @Get()
  async connect(@Query('token') token: string, @Res() res: Response) {
    try {
      console.log('Received token:', token ? 'Yes' : 'No');

      if (!token) {
        return res.status(401).json({ message: 'No token provided' });
      }

      // Verify the token
      const payload = this.jwtService.verify(token);
      console.log('Token verified for user:', payload.sub);

      // Get user from database
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });

      if (!user) {
        return res.status(401).json({ message: 'User not found' });
      }

      // Store user ID in state
      const state = Buffer.from(
        JSON.stringify({
          userId: user.id,
          timestamp: Date.now(),
        }),
      ).toString('base64');

      // Get QuickBooks auth URL
      const url = this.qbService.getAuthUrl(state);
      console.log('Redirecting to QuickBooks');

      // Redirect to QuickBooks
      return res.redirect(url);
    } catch (error) {
      console.error('Token verification failed:', error.message);
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
  }

  @Get('callback')
  async callback(
    @Query('code') code: string,
    @Query('realmId') realmId: string,
    @Query('state') state: string,
    @Res() res: Response,
  ) {
    try {
      console.log('Received code:', code);
      console.log('Received realmId:', realmId);

      // Decode state to get user ID
      let userId = '';
      if (state) {
        try {
          const stateData = JSON.parse(Buffer.from(state, 'base64').toString());
          userId = stateData.userId;
          console.log('User from state:', userId);
        } catch (e) {
          console.log('Could not parse state');
          return res.redirect('http://localhost:3000/dashboard?qb=error');
        }
      }

      // Exchange code for tokens
      const tokenData = await this.qbService.exchangeCodeForToken(code);
      console.log('Token data received');

      // Save QuickBooks tokens linked to the user
      await this.qbService.saveTokensForUser(userId, tokenData, realmId);

      // Redirect to your frontend with success message
      return res.redirect('http://localhost:3000/dashboard?qb=connected');
    } catch (error) {
      console.error('QuickBooks callback error:', error);
      return res.redirect('http://localhost:3000/dashboard?qb=error');
    }
  }

  @Get('status')
  async getConnectionStatus(
    @Query('token') token: string,
    @Res() res: Response,
  ) {
    try {
      const payload = this.jwtService.verify(token);
      const connection = await this.qbService.getTokensForUser(payload.sub);

      return res.json({
        connected: !!connection,
        realmId: connection?.realmId,
        expiresAt: connection?.expiresAt,
      });
    } catch (error) {
      return res.status(401).json({ message: 'Invalid token' });
    }
  }
}
