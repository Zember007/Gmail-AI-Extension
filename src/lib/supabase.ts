/**
 * Конфигурация и клиент для работы с Supabase
 */

import { createClient, SupabaseClient, User, Session } from '@supabase/supabase-js';

// Типы для базы данных
export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string;
          google_id: string;
          name: string | null;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          email: string;
          google_id: string;
          name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          google_id?: string;
          name?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      leads: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          company: string | null;
          email: string;
          phone: string | null;
          subject: string;
          date: string;
          gmail_url: string;
          gmail_message_id: string;
          confidence_score: number;
          lead_type: string | null;
          summary: string | null;
          is_processed: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          company?: string | null;
          email: string;
          phone?: string | null;
          subject: string;
          date: string;
          gmail_url: string;
          gmail_message_id: string;
          confidence_score: number;
          lead_type?: string | null;
          summary?: string | null;
          is_processed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          company?: string | null;
          email?: string;
          phone?: string | null;
          subject?: string;
          date?: string;
          gmail_url?: string;
          gmail_message_id?: string;
          confidence_score?: number;
          lead_type?: string | null;
          summary?: string | null;
          is_processed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      openai_requests: {
        Row: {
          id: string;
          user_id: string;
          email_id: string;
          request_type: string;
          request_data: any;
          response_data: any;
          tokens_used: number;
          cost: number;
          status: string;
          error_message: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          email_id: string;
          request_type: string;
          request_data: any;
          response_data?: any;
          tokens_used?: number;
          cost?: number;
          status?: string;
          error_message?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          email_id?: string;
          request_type?: string;
          request_data?: any;
          response_data?: any;
          tokens_used?: number;
          cost?: number;
          status?: string;
          error_message?: string | null;
          created_at?: string;
        };
      };
      user_settings: {
        Row: {
          id: string;
          user_id: string;
          openai_api_key: string | null;
          openai_model: string;
          max_tokens: number;
          confidence_threshold: number;
          auto_process: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          openai_api_key?: string | null;
          openai_model?: string;
          max_tokens?: number;
          confidence_threshold?: number;
          auto_process?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          openai_api_key?: string | null;
          openai_model?: string;
          max_tokens?: number;
          confidence_threshold?: number;
          auto_process?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
  };
}

// Конфигурация Supabase
export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export class SupabaseService {
  private static instance: SupabaseService | null = null;
  private client: SupabaseClient<Database> | null = null;
  private config: SupabaseConfig | null = null;

  private constructor() {}

  /**
   * Получить единственный экземпляр сервиса
   */
  static getInstance(): SupabaseService {
    if (!SupabaseService.instance) {
      SupabaseService.instance = new SupabaseService();
    }
    return SupabaseService.instance;
  }

  /**
   * Инициализировать клиент Supabase
   */
  async initialize(config: SupabaseConfig): Promise<void> {
    console.log('SupabaseService.initialize() вызван с конфигурацией:', {
      url: config.url,
      anonKeyLength: config.anonKey.length
    });
    
    this.config = config;
    
    // Проверяем валидность конфигурации
    if (!config.url || !config.anonKey) {
      throw new Error('Неверная конфигурация Supabase: URL и ключ обязательны');
    }
    
    // Проверяем формат URL
    try {
      new URL(config.url);
    } catch {
      throw new Error('Неверный формат URL Supabase');
    }
    
    // Проверяем формат ключа
    if (!config.anonKey.startsWith('eyJ')) {
      throw new Error('Неверный формат ключа Supabase');
    }
    
    try {
      // Пробуем создать клиент с разными уровнями конфигурации
      console.log('Попытка 1: Создаем клиент без дополнительных настроек...');
      
      try {
        // Сначала пробуем самую простую конфигурацию
        this.client = createClient<Database>(config.url, config.anonKey);
        console.log('Supabase клиент создан с базовой конфигурацией');
      } catch (basicError) {
        console.log('Базовая конфигурация не сработала, пробуем с auth настройками...');
        
        // Если не получилось, пробуем с минимальными auth настройками
        try {
          this.client = createClient<Database>(config.url, config.anonKey, {
            auth: {
              persistSession: false,
              detectSessionInUrl: false,
            },
          });
          console.log('Supabase клиент создан с минимальными auth настройками');
        } catch (authError) {
          console.log('Минимальные auth настройки не сработали, пробуем с Chrome storage...');
          
          // Последняя попытка - с Chrome storage
          this.client = createClient<Database>(config.url, config.anonKey, {
            auth: {
              persistSession: true,
              storageKey: 'gmail-extension-auth',
              storage: {
                getItem: async (key: string) => {
                  try {
                    const result = await chrome.storage.local.get([key]);
                    return result[key] || null;
                  } catch (error) {
                    console.error('Ошибка получения из storage:', error);
                    return null;
                  }
                },
                setItem: async (key: string, value: string) => {
                  try {
                    await chrome.storage.local.set({ [key]: value });
                  } catch (error) {
                    console.error('Ошибка сохранения в storage:', error);
                  }
                },
                removeItem: async (key: string) => {
                  try {
                    await chrome.storage.local.remove([key]);
                  } catch (error) {
                    console.error('Ошибка удаления из storage:', error);
                  }
                },
              },
              autoRefreshToken: false,
              detectSessionInUrl: false,
            },
          });
          console.log('Supabase клиент создан с Chrome storage');
        }
      }
      
      console.log('Supabase клиент создан успешно');
      
      // Тестируем подключение
      try {
        const { data, error } = await this.client.auth.getSession();
        if (error) {
          console.warn('Предупреждение при проверке сессии:', error);
        } else {
          console.log('Подключение к Supabase успешно');
        }
      } catch (error) {
        console.warn('Предупреждение при тестировании подключения:', error);
      }
      
    } catch (error) {
      console.error('Ошибка создания Supabase клиента:', error);
      throw new Error(`Ошибка инициализации Supabase: ${error instanceof Error ? error.message : 'Неизвестная ошибка'}`);
    }
  }

  /**
   * Получить клиент Supabase
   */
  getClient(): SupabaseClient<Database> {
    if (!this.client) {
      throw new Error('Supabase клиент не инициализирован. Вызовите initialize() сначала.');
    }
    return this.client;
  }

  /**
   * Авторизация через Google
   */
  async signInWithGoogle(): Promise<{ user: User | null; session: Session | null; error: any }> {
    const client = this.getClient();
    
    return await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        scopes: 'email profile https://www.googleapis.com/auth/gmail.readonly',
        redirectTo: chrome.runtime.getURL('src/popup/popup.html'),
      },
    });
  }

  /**
   * Выход из системы
   */
  async signOut(): Promise<{ error: any }> {
    const client = this.getClient();
    return await client.auth.signOut();
  }

  /**
   * Получить текущего пользователя
   */
  async getCurrentUser(): Promise<User | null> {
    const client = this.getClient();
    const { data: { user } } = await client.auth.getUser();
    return user;
  }

  /**
   * Получить текущую сессию
   */
  async getCurrentSession(): Promise<Session | null> {
    const client = this.getClient();
    const { data: { session } } = await client.auth.getSession();
    return session;
  }

  /**
   * Создать или обновить профиль пользователя
   */
  async upsertUserProfile(user: User): Promise<void> {
    const client = this.getClient();
    
    const { error } = await client
      .from('users')
      .upsert({
        id: user.id,
        email: user.email!,
        google_id: user.user_metadata?.sub || user.id,
        name: user.user_metadata?.full_name || user.user_metadata?.name,
        avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture,
        updated_at: new Date().toISOString(),
      });

    if (error) {
      throw new Error(`Ошибка создания/обновления профиля: ${error.message}`);
    }
  }

  /**
   * Сохранить лид в базе данных
   */
  async saveLead(lead: {
    name: string;
    company: string | null;
    email: string;
    phone: string | null;
    subject: string;
    date: string;
    gmail_url: string;
    gmail_message_id: string;
    confidence_score: number;
    lead_type: string | null;
    summary: string | null;
  }): Promise<string> {
    const client = this.getClient();
    const user = await this.getCurrentUser();
    
    if (!user) {
      throw new Error('Пользователь не авторизован');
    }

    const { data, error } = await client
      .from('leads')
      .insert({
        user_id: user.id,
        ...lead,
        is_processed: true,
      })
      .select('id')
      .single();

    if (error) {
      throw new Error(`Ошибка сохранения лида: ${error.message}`);
    }

    return data.id;
  }

  /**
   * Получить все лиды пользователя
   */
  async getUserLeads(limit = 100, offset = 0): Promise<Database['public']['Tables']['leads']['Row'][]> {
    const client = this.getClient();
    const user = await this.getCurrentUser();
    
    if (!user) {
      throw new Error('Пользователь не авторизован');
    }

    const { data, error } = await client
      .from('leads')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw new Error(`Ошибка получения лидов: ${error.message}`);
    }

    return data || [];
  }

  /**
   * Удалить лид
   */
  async deleteLead(leadId: string): Promise<void> {
    const client = this.getClient();
    const user = await this.getCurrentUser();
    
    if (!user) {
      throw new Error('Пользователь не авторизован');
    }

    const { error } = await client
      .from('leads')
      .delete()
      .eq('id', leadId)
      .eq('user_id', user.id);

    if (error) {
      throw new Error(`Ошибка удаления лида: ${error.message}`);
    }
  }

  /**
   * Сохранить запрос к OpenAI
   */
  async saveOpenAIRequest(request: {
    email_id: string;
    request_type: string;
    request_data: any;
    response_data?: any;
    tokens_used?: number;
    cost?: number;
    status?: string;
    error_message?: string | null;
  }): Promise<string> {
    const client = this.getClient();
    const user = await this.getCurrentUser();
    
    if (!user) {
      throw new Error('Пользователь не авторизован');
    }

    const { data, error } = await client
      .from('openai_requests')
      .insert({
        user_id: user.id,
        status: 'pending',
        tokens_used: 0,
        cost: 0,
        ...request,
      })
      .select('id')
      .single();

    if (error) {
      throw new Error(`Ошибка сохранения запроса OpenAI: ${error.message}`);
    }

    return data.id;
  }

  /**
   * Обновить запрос к OpenAI
   */
  async updateOpenAIRequest(
    requestId: string,
    updates: {
      response_data?: any;
      tokens_used?: number;
      cost?: number;
      status?: string;
      error_message?: string | null;
    }
  ): Promise<void> {
    const client = this.getClient();
    const user = await this.getCurrentUser();
    
    if (!user) {
      throw new Error('Пользователь не авторизован');
    }

    const { error } = await client
      .from('openai_requests')
      .update(updates)
      .eq('id', requestId)
      .eq('user_id', user.id);

    if (error) {
      throw new Error(`Ошибка обновления запроса OpenAI: ${error.message}`);
    }
  }

  /**
   * Получить настройки пользователя
   */
  async getUserSettings(): Promise<Database['public']['Tables']['user_settings']['Row'] | null> {
    const client = this.getClient();
    const user = await this.getCurrentUser();
    
    if (!user) {
      throw new Error('Пользователь не авторизован');
    }

    const { data, error } = await client
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 = not found
      throw new Error(`Ошибка получения настроек: ${error.message}`);
    }

    return data;
  }

  /**
   * Сохранить настройки пользователя
   */
  async saveUserSettings(settings: {
    openai_api_key?: string | null;
    openai_model?: string;
    max_tokens?: number;
    confidence_threshold?: number;
    auto_process?: boolean;
  }): Promise<void> {
    const client = this.getClient();
    const user = await this.getCurrentUser();
    
    if (!user) {
      throw new Error('Пользователь не авторизован');
    }

    const { error } = await client
      .from('user_settings')
      .upsert({
        user_id: user.id,
        openai_model: 'gpt-3.5-turbo',
        max_tokens: 500,
        confidence_threshold: 50,
        auto_process: false,
        ...settings,
        updated_at: new Date().toISOString(),
      });

    if (error) {
      throw new Error(`Ошибка сохранения настроек: ${error.message}`);
    }
  }

  /**
   * Получить статистику пользователя
   */
  async getUserStats(): Promise<{
    totalLeads: number;
    totalRequests: number;
    totalTokensUsed: number;
    totalCost: number;
  }> {
    const client = this.getClient();
    const user = await this.getCurrentUser();
    
    if (!user) {
      throw new Error('Пользователь не авторизован');
    }

    // Получаем количество лидов
    const { count: totalLeads, error: leadsError } = await client
      .from('leads')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id);

    if (leadsError) {
      throw new Error(`Ошибка получения статистики лидов: ${leadsError.message}`);
    }

    // Получаем статистику по OpenAI запросам
    const { data: requestsStats, error: requestsError } = await client
      .from('openai_requests')
      .select('tokens_used, cost')
      .eq('user_id', user.id)
      .eq('status', 'completed');

    if (requestsError) {
      throw new Error(`Ошибка получения статистики запросов: ${requestsError.message}`);
    }

    const totalRequests = requestsStats?.length || 0;
    const totalTokensUsed = requestsStats?.reduce((sum, req) => sum + (req.tokens_used || 0), 0) || 0;
    const totalCost = requestsStats?.reduce((sum, req) => sum + (req.cost || 0), 0) || 0;

    return {
      totalLeads: totalLeads || 0,
      totalRequests,
      totalTokensUsed,
      totalCost,
    };
  }
}

// Экспорт единственного экземпляра
export const supabase = SupabaseService.getInstance();
