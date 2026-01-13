/**
 * Новый сервис для работы с OpenAI через Edge Functions
 * Убирает необходимость хранения API ключей в расширении
 */

import { ApiClient } from './api-client';
import { ProcessedEmail } from './gmail-new';
import { Lead } from '../utils/mockAnalyzer';

export interface LeadExtractionResult {
  isLead: boolean;
  confidence: number;
  extractedData?: {
    name?: string;
    company?: string;
    email?: string;
    phone?: string;
    leadType?: string;
    summary?: string;
  };
  reasoning?: string;
}

export class OpenAIService {
  /**
   * Анализировать письмо на предмет лида через Edge Function
   */
  static async analyzeEmailForLead(
    email: ProcessedEmail, 
    model: string = 'gpt-3.5-turbo'
  ): Promise<LeadExtractionResult> {
    try {
      console.log(`Анализ письма ${email.id} через Edge Function...`);
      
      const result = await ApiClient.analyzeEmailForLead(email, model);
      
      console.log(`Результат анализа: ${result.isLead ? 'Лид' : 'Не лид'} (${result.confidence}%)`);
      return result;
    } catch (error) {
      console.error('Ошибка анализа письма через Edge Function:', error);
      throw error;
    }
  }

  /**
   * Пакетная обработка писем через Edge Function
   */
  static async analyzeEmails(
    emails: ProcessedEmail[], 
    model: string = 'gpt-3.5-turbo',
    onProgress?: (processed: number, total: number) => void
  ): Promise<Lead[]> {
    try {
      const total = emails.length;
      console.log(`Начинаем анализ ${total} писем через Edge Function...`);

      // Для больших объемов данных делаем пакетную обработку
      const batchSize = 5; // Обрабатываем по 5 писем за раз
      const allLeads: Lead[] = [];

      for (let i = 0; i < emails.length; i += batchSize) {
        const batch = emails.slice(i, i + batchSize);
        
        try {
          const batchLeads = await ApiClient.analyzeEmailsBatch(batch, model);
          allLeads.push(...batchLeads);
          
          if (onProgress) {
            onProgress(Math.min(i + batchSize, total), total);
          }
          
          // Задержка между пакетами для снижения нагрузки
          if (i + batchSize < emails.length) {
            await new Promise(resolve => setTimeout(resolve, 2000));
          }
        } catch (error) {
          console.error(`Ошибка анализа пакета ${i}-${i + batchSize}:`, error);
          
          if (onProgress) {
            onProgress(Math.min(i + batchSize, total), total);
          }
        }
      }

      console.log(`Анализ завершен. Найдено ${allLeads.length} лидов из ${total} писем`);
      return allLeads;
    } catch (error) {
      console.error('Ошибка пакетного анализа через Edge Function:', error);
      throw error;
    }
  }

  /**
   * Проверить доступность OpenAI API через Edge Function
   */
  static async checkApiAvailability(): Promise<boolean> {
    try {
      const health = await ApiClient.checkFunctionsHealth();
      return health.openai;
    } catch (error) {
      console.error('Ошибка проверки доступности OpenAI API:', error);
      return false;
    }
  }

  /**
   * Получить поддерживаемые модели (заглушка для UI)
   */
  static getSupportedModels(): Array<{ value: string; label: string; description: string }> {
    return [
      {
        value: 'gpt-3.5-turbo',
        label: 'GPT-3.5 Turbo',
        description: 'Быстрая и экономичная модель для большинства задач'
      },
      {
        value: 'gpt-4',
        label: 'GPT-4',
        description: 'Более точная модель для сложных задач (дороже)'
      },
      {
        value: 'gpt-4-turbo-preview',
        label: 'GPT-4 Turbo',
        description: 'Новейшая модель с улучшенными возможностями'
      }
    ];
  }
}
