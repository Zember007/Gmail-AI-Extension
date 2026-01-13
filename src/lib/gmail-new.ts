/**
 * Новый сервис для работы с Gmail через Edge Functions
 * Заменяет прямые вызовы Gmail API
 */

import { ApiClient } from './api-client';

export interface GmailMessage {
  id: string;
  threadId: string;
  labelIds: string[];
  snippet: string;
  payload: {
    headers: Array<{ name: string; value: string }>;
    body?: {
      data?: string;
    };
    parts?: Array<{
      mimeType: string;
      body?: {
        data?: string;
      };
    }>;
  };
  internalDate: string;
}

export interface ProcessedEmail {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  body: string;
  snippet: string;
}

export class GmailService {
  /**
   * Получить список сообщений через Edge Function
   */
  static async getMessages(token: string, options: {
    maxResults?: number;
    query?: string;
    labelIds?: string[];
  } = {}): Promise<{ messages: { id: string; threadId: string }[]; nextPageToken?: string }> {
    return ApiClient.getGmailMessages(token, options);
  }

  /**
   * Получить детали сообщения через Edge Function
   */
  static async getMessage(token: string, messageId: string): Promise<GmailMessage> {
    return ApiClient.getGmailMessage(token, messageId);
  }

  /**
   * Получить последние сообщения для анализа лидов через Edge Function
   */
  static async getRecentMessages(token: string, days: number = 7): Promise<ProcessedEmail[]> {
    try {
      console.log(`Запрос последних сообщений за ${days} дней через Edge Function...`);
      
      const messages = await ApiClient.getRecentGmailMessages(token, days);
      
      console.log(`Получено ${messages.length} сообщений через Edge Function`);
      return messages;
    } catch (error) {
      console.error('Ошибка получения сообщений через Edge Function:', error);
      throw error;
    }
  }

  /**
   * Проверить, содержит ли сообщение потенциальную контактную информацию
   */
  static isPotentialLead(email: ProcessedEmail): boolean {
    const content = `${email.subject} ${email.body}`.toLowerCase();
    
    // Ключевые слова, указывающие на потенциальных лидов
    const leadKeywords = [
      'сотрудничество', 'партнерство', 'предложение', 'заказ', 'услуга',
      'коммерческое', 'бизнес', 'проект', 'заинтересован', 'рассмотрение',
      'cooperation', 'partnership', 'proposal', 'business', 'interested',
      'collaboration', 'inquiry', 'quote', 'service', 'opportunity'
    ];

    // Проверяем наличие контактной информации
    const hasPhone = /(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/.test(content);
    const hasEmail = /@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(content);
    const hasKeywords = leadKeywords.some(keyword => content.includes(keyword));

    return hasKeywords || hasPhone || hasEmail;
  }

  /**
   * Фильтровать сообщения для поиска потенциальных лидов
   */
  static filterPotentialLeads(emails: ProcessedEmail[]): ProcessedEmail[] {
    return emails.filter(email => this.isPotentialLead(email));
  }

  /**
   * Проверить доступность Gmail API через Edge Function
   */
  static async checkApiAvailability(): Promise<boolean> {
    try {
      const health = await ApiClient.checkFunctionsHealth();
      return health.gmail;
    } catch (error) {
      console.error('Ошибка проверки доступности Gmail API:', error);
      return false;
    }
  }
}
