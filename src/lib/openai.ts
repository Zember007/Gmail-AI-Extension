/**
 * Сервис для работы с OpenAI API с интеграцией Supabase
 */

import { ProcessedEmail } from './gmail';
import { Lead } from '../utils/mockAnalyzer';
import { supabase } from './supabase';
import { OPENAI_REQUEST_TYPES, REQUEST_STATUSES, type OpenAIRequestType } from '../config/supabase.config';

export interface OpenAIConfig {
  apiKey: string;
  model?: string;
  maxTokens?: number;
}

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
  private static readonly DEFAULT_MODEL = 'gpt-3.5-turbo';
  private static readonly DEFAULT_MAX_TOKENS = 500;
  private static readonly API_URL = 'https://api.openai.com/v1/chat/completions';

  /**
   * Промпт для анализа писем на предмет лидов
   */
  private static getLeadAnalysisPrompt(email: ProcessedEmail): string {
    return `
Проанализируй следующее письмо и определи, является ли отправитель потенциальным лидом (клиентом).

ПИСЬМО:
От: ${email.from}
Кому: ${email.to}
Тема: ${email.subject}
Дата: ${email.date}
Содержание: ${email.body}

ЗАДАЧА:
Определи, является ли это письмо от потенциального клиента/лида и извлеки контактную информацию.

КРИТЕРИИ ЛИДА:
- Запрос услуг или продуктов
- Предложение сотрудничества
- Коммерческие запросы
- Заинтересованность в бизнесе
- Запрос информации о продуктах/услугах

ОТВЕТ В JSON ФОРМАТЕ:
{
  "isLead": boolean,
  "confidence": number (0-100),
  "extractedData": {
    "name": "имя контакта",
    "company": "название компании",
    "email": "email адрес",
    "phone": "телефон",
    "leadType": "тип лида (B2B, B2C, партнер, etc)",
    "summary": "краткое описание запроса"
  },
  "reasoning": "краткое объяснение решения"
}

Если это НЕ лид (спам, newsletters, уведомления), установи isLead: false.
Извлекай только реальную контактную информацию из письма.
`;
  }

  /**
   * Выполнить запрос к OpenAI API
   */
  private static async makeRequest(config: OpenAIConfig, messages: any[]): Promise<any> {
    const response = await fetch(this.API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: config.model || this.DEFAULT_MODEL,
        messages: messages,
        max_tokens: config.maxTokens || this.DEFAULT_MAX_TOKENS,
        temperature: 0.1, // Низкая температура для более точных результатов
        response_format: { type: 'json_object' }
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`OpenAI API error: ${response.status} ${response.statusText} - ${errorData.error?.message || 'Unknown error'}`);
    }

    return response.json();
  }

  /**
   * Анализировать письмо на предмет лида с сохранением в Supabase
   */
  static async analyzeEmailForLead(email: ProcessedEmail, config: OpenAIConfig): Promise<LeadExtractionResult> {
    let requestId: string | null = null;
    
    try {
      // Сохраняем запрос в Supabase
      requestId = await supabase.saveOpenAIRequest({
        email_id: email.id,
        request_type: OPENAI_REQUEST_TYPES.LEAD_ANALYSIS,
        request_data: {
          email: {
            from: email.from,
            subject: email.subject,
            date: email.date,
            body: email.body.substring(0, 1000) // Обрезаем для экономии места
          },
          config: {
            model: config.model || this.DEFAULT_MODEL,
            maxTokens: config.maxTokens || this.DEFAULT_MAX_TOKENS
          }
        },
        status: REQUEST_STATUSES.PROCESSING
      });

      const prompt = this.getLeadAnalysisPrompt(email);
      
      const messages = [
        {
          role: 'system',
          content: 'Ты эксперт по анализу деловой переписки и выявлению потенциальных клиентов. Отвечай только в JSON формате.'
        },
        {
          role: 'user',
          content: prompt
        }
      ];

      const response = await this.makeRequest(config, messages);
      
      if (!response.choices || response.choices.length === 0) {
        throw new Error('Пустой ответ от OpenAI API');
      }

      const content = response.choices[0].message.content;
      const result = JSON.parse(content) as LeadExtractionResult;
      
      // Валидация результата
      if (typeof result.isLead !== 'boolean' || typeof result.confidence !== 'number') {
        throw new Error('Некорректный формат ответа от OpenAI');
      }

      // Вычисляем стоимость запроса
      const tokensUsed = response.usage?.total_tokens || 0;
      const cost = this.calculateCost(config.model || this.DEFAULT_MODEL, tokensUsed);

      // Обновляем запрос с результатом
      if (requestId) {
        await supabase.updateOpenAIRequest(requestId, {
          response_data: result,
          tokens_used: tokensUsed,
          cost: cost,
          status: REQUEST_STATUSES.COMPLETED
        });
      }

      return result;
    } catch (error) {
      console.error('Ошибка анализа письма через OpenAI:', error);
      
      // Обновляем запрос с ошибкой
      if (requestId) {
        await supabase.updateOpenAIRequest(requestId, {
          status: REQUEST_STATUSES.FAILED,
          error_message: error instanceof Error ? error.message : 'Неизвестная ошибка'
        });
      }
      
      throw error;
    }
  }

  /**
   * Пакетная обработка писем
   */
  static async analyzeEmails(emails: ProcessedEmail[], config: OpenAIConfig, onProgress?: (processed: number, total: number) => void): Promise<Lead[]> {
    const leads: Lead[] = [];
    const total = emails.length;

    console.log(`Начинаем анализ ${total} писем через OpenAI...`);

    for (let i = 0; i < emails.length; i++) {
      const email = emails[i];
      
      try {
        const result = await this.analyzeEmailForLead(email, config);
        
        if (result.isLead && result.confidence >= 50) { // Минимальный порог уверенности
          const lead: Lead = {
            id: email.id,
            name: result.extractedData?.name || this.extractNameFromEmail(email.from),
            company: result.extractedData?.company || this.extractCompanyFromEmail(email.from),
            email: result.extractedData?.email || this.extractEmailFromString(email.from),
            phone: result.extractedData?.phone || this.extractPhoneFromContent(email.body),
            subject: email.subject,
            date: email.date.split('T')[0], // Только дата без времени
            gmailUrl: `https://mail.google.com/mail/u/0/#inbox/${email.id}`
          };

          // Сохраняем лид в Supabase
          try {
            await supabase.saveLead({
              name: lead.name,
              company: lead.company || null,
              email: lead.email,
              phone: lead.phone || null,
              subject: lead.subject,
              date: lead.date,
              gmail_url: lead.gmailUrl,
              gmail_message_id: email.id,
              confidence_score: result.confidence,
              lead_type: result.extractedData?.leadType || null,
              summary: result.extractedData?.summary || null,
            });
          } catch (supabaseError) {
            console.error('Ошибка сохранения лида в Supabase:', supabaseError);
            // Продолжаем работу даже если не удалось сохранить в Supabase
          }

          leads.push(lead);
          console.log(`Найден лид: ${lead.name} (${lead.company})`);
        }

        if (onProgress) {
          onProgress(i + 1, total);
        }

        // Задержка между запросами для соблюдения лимитов API
        if (i < emails.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000)); // 1 секунда между запросами
        }
      } catch (error) {
        console.error(`Ошибка анализа письма ${email.id}:`, error);
        
        if (onProgress) {
          onProgress(i + 1, total);
        }
      }
    }

    console.log(`Анализ завершен. Найдено ${leads.length} лидов из ${total} писем`);
    return leads;
  }

  /**
   * Извлечь имя из email адреса
   */
  private static extractNameFromEmail(emailString: string): string {
    // Попытка извлечь имя из строки типа "John Doe <john@example.com>"
    const nameMatch = emailString.match(/^([^<]+)</);
    if (nameMatch) {
      return nameMatch[1].trim().replace(/"/g, '');
    }

    // Если имя не найдено, используем часть до @ из email
    const emailMatch = emailString.match(/([^@]+)@/);
    if (emailMatch) {
      return emailMatch[1].replace(/[._]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    }

    return 'Неизвестно';
  }

  /**
   * Извлечь компанию из email адреса
   */
  private static extractCompanyFromEmail(emailString: string): string {
    const emailMatch = emailString.match(/@([^>]+)/);
    if (emailMatch) {
      const domain = emailMatch[1].toLowerCase();
      
      // Исключаем популярные почтовые сервисы
      const excludeDomains = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'mail.ru', 'yandex.ru'];
      if (!excludeDomains.some(excluded => domain.includes(excluded))) {
        return domain.replace(/\.(com|ru|org|net)$/, '').replace(/\./g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      }
    }

    return 'Не указана';
  }

  /**
   * Извлечь email из строки
   */
  private static extractEmailFromString(text: string): string {
    const emailMatch = text.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
    return emailMatch ? emailMatch[1] : '';
  }

  /**
   * Извлечь телефон из текста
   */
  private static extractPhoneFromContent(text: string): string {
    const phonePattern = /(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/;
    const phoneMatch = text.match(phonePattern);
    return phoneMatch ? phoneMatch[0] : '';
  }

  /**
   * Проверить валидность API ключа
   */
  static async validateApiKey(apiKey: string): Promise<boolean> {
    try {
      const response = await fetch('https://api.openai.com/v1/models', {
        headers: {
          'Authorization': `Bearer ${apiKey}`
        }
      });

      return response.ok;
    } catch (error) {
      console.error('Ошибка проверки API ключа:', error);
      return false;
    }
  }

  /**
   * Расчет стоимости запроса OpenAI
   */
  private static calculateCost(model: string, tokensUsed: number): number {
    // Цены за 1000 токенов (в долларах) по состоянию на 2024
    const pricing: Record<string, { input: number; output: number }> = {
      'gpt-3.5-turbo': { input: 0.0015, output: 0.002 },
      'gpt-3.5-turbo-1106': { input: 0.001, output: 0.002 },
      'gpt-4': { input: 0.03, output: 0.06 },
      'gpt-4-1106-preview': { input: 0.01, output: 0.03 },
      'gpt-4-turbo-preview': { input: 0.01, output: 0.03 },
    };

    const modelPricing = pricing[model] || pricing['gpt-3.5-turbo'];
    
    // Упрощенный расчет - используем среднюю стоимость input/output
    const averagePrice = (modelPricing.input + modelPricing.output) / 2;
    
    return (tokensUsed / 1000) * averagePrice;
  }

  /**
   * Получить настройки OpenAI из Supabase
   */
  static async getOpenAIConfigFromSupabase(): Promise<OpenAIConfig | null> {
    try {
      const settings = await supabase.getUserSettings();
      
      if (!settings?.openai_api_key) {
        return null;
      }

      return {
        apiKey: settings.openai_api_key,
        model: settings.openai_model || this.DEFAULT_MODEL,
        maxTokens: settings.max_tokens || this.DEFAULT_MAX_TOKENS,
      };
    } catch (error) {
      console.error('Ошибка получения настроек OpenAI из Supabase:', error);
      return null;
    }
  }

  /**
   * Сохранить настройки OpenAI в Supabase
   */
  static async saveOpenAIConfigToSupabase(config: OpenAIConfig): Promise<void> {
    try {
      await supabase.saveUserSettings({
        openai_api_key: config.apiKey,
        openai_model: config.model || this.DEFAULT_MODEL,
        max_tokens: config.maxTokens || this.DEFAULT_MAX_TOKENS,
      });
    } catch (error) {
      console.error('Ошибка сохранения настроек OpenAI в Supabase:', error);
      throw error;
    }
  }
}
