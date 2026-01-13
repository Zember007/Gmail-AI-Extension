/**
 * Сервис для работы с Gmail API
 */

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
  private static readonly BASE_URL = 'https://www.googleapis.com/gmail/v1';

  /**
   * Выполнить запрос к Gmail API
   */
  private static async makeRequest(endpoint: string, token: string): Promise<any> {
    const response = await fetch(`${this.BASE_URL}${endpoint}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`Gmail API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Получить список сообщений
   */
  static async getMessages(token: string, options: {
    maxResults?: number;
    query?: string;
    labelIds?: string[];
  } = {}): Promise<{ messages: { id: string; threadId: string }[]; nextPageToken?: string }> {
    const params = new URLSearchParams({
      maxResults: (options.maxResults || 50).toString(),
      ...(options.query && { q: options.query }),
      ...(options.labelIds && { labelIds: options.labelIds.join(',') })
    });

    return this.makeRequest(`/users/me/messages?${params}`, token);
  }

  /**
   * Получить детали сообщения
   */
  static async getMessage(token: string, messageId: string): Promise<GmailMessage> {
    return this.makeRequest(`/users/me/messages/${messageId}`, token);
  }

  /**
   * Декодировать base64 данные из Gmail
   */
  private static decodeBase64(data: string): string {
    try {
      // Gmail использует base64url encoding
      const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
      return decodeURIComponent(escape(atob(base64)));
    } catch (error) {
      console.error('Ошибка декодирования base64:', error);
      return '';
    }
  }

  /**
   * Извлечь заголовок из сообщения
   */
  private static getHeader(message: GmailMessage, headerName: string): string {
    const header = message.payload.headers.find(h => 
      h.name.toLowerCase() === headerName.toLowerCase()
    );
    return header?.value || '';
  }

  /**
   * Извлечь тело сообщения
   */
  private static extractBody(message: GmailMessage): string {
    // Попытка получить текстовое содержимое
    if (message.payload.body?.data) {
      return this.decodeBase64(message.payload.body.data);
    }

    // Поиск в частях сообщения
    if (message.payload.parts) {
      for (const part of message.payload.parts) {
        if (part.mimeType === 'text/plain' && part.body?.data) {
          return this.decodeBase64(part.body.data);
        }
      }
      
      // Если нет text/plain, попробуем text/html
      for (const part of message.payload.parts) {
        if (part.mimeType === 'text/html' && part.body?.data) {
          const htmlContent = this.decodeBase64(part.body.data);
          // Простое удаление HTML тегов
          return htmlContent.replace(/<[^>]*>/g, '').replace(/&[^;]+;/g, ' ');
        }
      }
    }

    return message.snippet || '';
  }

  /**
   * Обработать сообщение Gmail в удобный формат
   */
  static processMessage(message: GmailMessage): ProcessedEmail {
    return {
      id: message.id,
      threadId: message.threadId,
      subject: this.getHeader(message, 'Subject'),
      from: this.getHeader(message, 'From'),
      to: this.getHeader(message, 'To'),
      date: new Date(parseInt(message.internalDate)).toISOString(),
      body: this.extractBody(message),
      snippet: message.snippet
    };
  }

  /**
   * Получить последние сообщения для анализа лидов
   */
  static async getRecentMessages(token: string, days: number = 7): Promise<ProcessedEmail[]> {
    try {
      // Запрос последних сообщений за указанное количество дней
      const sinceDate = new Date();
      sinceDate.setDate(sinceDate.getDate() - days);
      const dateQuery = sinceDate.toISOString().split('T')[0].replace(/-/g, '/');
      
      const query = `after:${dateQuery} in:inbox`;
      
      console.log('Запрос к Gmail API:', query);
      
      const messagesList = await this.getMessages(token, {
        maxResults: 100,
        query: query
      });

      if (!messagesList.messages || messagesList.messages.length === 0) {
        console.log('Сообщения не найдены');
        return [];
      }

      console.log(`Найдено ${messagesList.messages.length} сообщений`);

      // Получаем детали для каждого сообщения
      const messages: ProcessedEmail[] = [];
      
      // Обрабатываем сообщения пакетами для избежания лимитов API
      const batchSize = 10;
      for (let i = 0; i < messagesList.messages.length; i += batchSize) {
        const batch = messagesList.messages.slice(i, i + batchSize);
        
        const batchPromises = batch.map(async (msg) => {
          try {
            const fullMessage = await this.getMessage(token, msg.id);
            return this.processMessage(fullMessage);
          } catch (error) {
            console.error(`Ошибка получения сообщения ${msg.id}:`, error);
            return null;
          }
        });

        const batchResults = await Promise.all(batchPromises);
        messages.push(...batchResults.filter((msg): msg is ProcessedEmail => msg !== null));
        
        // Небольшая задержка между пакетами
        if (i + batchSize < messagesList.messages.length) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }

      console.log(`Обработано ${messages.length} сообщений`);
      return messages;
    } catch (error) {
      console.error('Ошибка получения сообщений из Gmail:', error);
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
}
