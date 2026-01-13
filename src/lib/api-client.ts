/**
 * Клиент для работы с Edge Functions Supabase
 * Все запросы к внешним API (Gmail, OpenAI) теперь проходят через Edge Functions
 */

import { supabase } from './supabase';
import { ProcessedEmail } from './gmail';

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

export class ApiClient {
  private static readonly FUNCTIONS_URL = import.meta.env.VITE_SUPABASE_URL + '/functions/v1';
  
  /**
   * Выполнить запрос к Edge Function
   */
  private static async callFunction<T>(
    functionName: string,
    payload: any
  ): Promise<T> {
    const session = await supabase.getCurrentSession();
    if (!session) {
      throw new Error('User not authenticated');
    }

    const response = await fetch(`${this.FUNCTIONS_URL}/${functionName}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const result: ApiResponse<T> = await response.json();
    
    if (!result.success) {
      throw new Error(result.error || 'API request failed');
    }

    return result.data!;
  }

  /**
   * Gmail API Functions
   */
  static async getGmailMessages(
    accessToken: string,
    options?: {
      maxResults?: number;
      query?: string;
      labelIds?: string[];
    }
  ): Promise<{ messages: { id: string; threadId: string }[]; nextPageToken?: string }> {
    return this.callFunction('gmail-api', {
      action: 'getMessages',
      accessToken,
      options,
    });
  }

  static async getGmailMessage(
    accessToken: string,
    messageId: string
  ): Promise<any> {
    return this.callFunction('gmail-api', {
      action: 'getMessage',
      accessToken,
      messageId,
    });
  }

  static async getRecentGmailMessages(
    accessToken: string,
    days: number = 7
  ): Promise<ProcessedEmail[]> {
    return this.callFunction('gmail-api', {
      action: 'getRecentMessages',
      accessToken,
      days,
    });
  }

  /**
   * OpenAI API Functions
   */
  static async analyzeEmailForLead(
    email: ProcessedEmail,
    model: string = 'gpt-3.5-turbo'
  ): Promise<any> {
    return this.callFunction('openai-api', {
      action: 'analyzeEmail',
      email,
      model,
    });
  }

  static async analyzeEmailsBatch(
    emails: ProcessedEmail[],
    model: string = 'gpt-3.5-turbo'
  ): Promise<any[]> {
    return this.callFunction('openai-api', {
      action: 'analyzeEmails',
      emails,
      model,
    });
  }

  /**
   * Проверить статус Edge Functions
   */
  static async checkFunctionsHealth(): Promise<{
    gmail: boolean;
    openai: boolean;
  }> {
    try {
      const session = await supabase.getCurrentSession();
      if (!session) {
        return { gmail: false, openai: false };
      }

      const gmailCheck = fetch(`${this.FUNCTIONS_URL}/gmail-api`, {
        method: 'OPTIONS',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });

      const openaiCheck = fetch(`${this.FUNCTIONS_URL}/openai-api`, {
        method: 'OPTIONS',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });

      const [gmailResponse, openaiResponse] = await Promise.all([
        gmailCheck.catch(() => null),
        openaiCheck.catch(() => null),
      ]);

      return {
        gmail: gmailResponse?.ok || false,
        openai: openaiResponse?.ok || false,
      };
    } catch (error) {
      console.error('Error checking functions health:', error);
      return { gmail: false, openai: false };
    }
  }
}

/**
 * Устаревший интерфейс для совместимости
 * @deprecated Используйте ApiClient напрямую
 */
export const EdgeFunctionsService = ApiClient;
