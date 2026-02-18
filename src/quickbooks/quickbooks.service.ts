import { Injectable } from '@nestjs/common';
import axios from 'axios';
import * as qs from 'qs';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class QuickbooksService {
  constructor(private prisma: PrismaService) {}

  private clientId = process.env.QUICKBOOKS_CLIENT_ID;
  private clientSecret = process.env.QUICKBOOKS_CLIENT_SECRET;
  private redirectUri = process.env.QUICKBOOKS_REDIRECT_URI;

  // Generate QuickBooks OAuth URL
  getAuthUrl(state?: string): string {
    const baseUrl = 'https://appcenter.intuit.com/connect/oauth2';
    const params = qs.stringify({
      client_id: this.clientId,
      response_type: 'code',
      scope: 'com.intuit.quickbooks.accounting',
      redirect_uri: this.redirectUri,
      state: state || 'random_state_string', // Use provided state or default
    });

    return `${baseUrl}?${params}`;
  }

  // Exchange authorization code for access & refresh tokens
  async exchangeCodeForToken(code: string) {
    const tokenUrl =
      'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer';
    const basicAuth = Buffer.from(
      `${this.clientId}:${this.clientSecret}`,
    ).toString('base64');

    try {
      const response = await axios.post(
        tokenUrl,
        qs.stringify({
          grant_type: 'authorization_code',
          code,
          redirect_uri: this.redirectUri,
        }),
        {
          headers: {
            Authorization: `Basic ${basicAuth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          timeout: 10000,
        },
      );

      return response.data;
    } catch (error: any) {
      console.log('STATUS:', error.response?.status);
      console.log('DATA:', error.response?.data);
      console.log('ERROR:', error.message);
      throw error;
    }
  }

  // Save or update QuickBooks tokens for a given user
  async saveTokensForUser(userId: string, tokenData: any, realmId: string) {
    const expiresAt = new Date(Date.now() + tokenData.expires_in * 1000);

    return this.prisma.quickbooksConnection.upsert({
      where: { realmId },
      update: {
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt,
        userId,
      },
      create: {
        realmId,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt,
        userId,
      },
    });
  }

  // Optional: fetch stored tokens for a user
  async getTokensForUser(userId: string) {
    return this.prisma.quickbooksConnection.findFirst({
      where: { userId },
    });
  }
}
