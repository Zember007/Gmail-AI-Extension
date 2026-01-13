/**
 * Конфигурация Supabase
 */

export interface SupabaseEnvironmentConfig {
  url: string;
  anonKey: string;
}

/**
 * Получить конфигурацию Supabase из переменных окружения или хранилища
 */
export const getSupabaseConfig = async (): Promise<SupabaseEnvironmentConfig> => {
  console.log('Получение конфигурации Supabase...');
  
  // Способ 1: Пытаемся получить из переменных окружения Vite
  let envUrl: string | undefined;
  let envKey: string | undefined;
  
  try {
    // Пробуем разные способы доступа к переменным окружения
    envUrl = (import.meta as any)?.env?.VITE_SUPABASE_URL;
    envKey = (import.meta as any)?.env?.VITE_SUPABASE_ANON_KEY;
    
    // Альтернативный способ через process.env (если доступен)
    if (!envUrl || !envKey) {
      envUrl = (globalThis as any)?.process?.env?.VITE_SUPABASE_URL;
      envKey = (globalThis as any)?.process?.env?.VITE_SUPABASE_ANON_KEY;
    }
    
    console.log('Переменные окружения:', {
      envUrl: envUrl ? 'найдена' : 'не найдена',
      envKey: envKey ? 'найдена' : 'не найдена',
      envKeyLength: envKey?.length || 0
    });

    if (envUrl && envKey) {
      console.log('Используем конфигурацию из переменных окружения');
      return {
        url: envUrl,
        anonKey: envKey,
      };
    }
  } catch (error) {
    console.warn('Ошибка при чтении переменных окружения:', error);
  }

  // Способ 2: Получаем из Chrome storage
  try {
    console.log('Пытаемся получить конфигурацию из Chrome storage...');
    const result = await chrome.storage.local.get(['supabase_url', 'supabase_anon_key']);
    
    console.log('Chrome storage результат:', {
      hasUrl: !!result.supabase_url,
      hasKey: !!result.supabase_anon_key,
      keyLength: result.supabase_anon_key?.length || 0
    });
    
    if (result.supabase_url && result.supabase_anon_key) {
      console.log('Используем конфигурацию из Chrome storage');
      return {
        url: result.supabase_url,
        anonKey: result.supabase_anon_key,
      };
    }
  } catch (error) {
    console.error('Ошибка получения конфигурации Supabase из storage:', error);
  }

  // Способ 3: Fallback конфигурация для тестирования
  console.log('Используем fallback конфигурацию');
  return {
    url: 'https://miiiuybkltzdcuwbzprq.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1paWl1eWJrbHR6ZGN1d2J6cHJxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTYzODY1NzgsImV4cCI6MjA3MTk2MjU3OH0.9IpMXm_Nncs95mdGiJHJgS_xLAZVMcgflCzbem--bw8',
  };
};

/**
 * Сохранить конфигурацию Supabase в Chrome storage
 */
export const saveSupabaseConfig = async (config: SupabaseEnvironmentConfig): Promise<void> => {
  try {
    await chrome.storage.local.set({
      supabase_url: config.url,
      supabase_anon_key: config.anonKey,
    });
  } catch (error) {
    console.error('Ошибка сохранения конфигурации Supabase:', error);
    throw error;
  }
};

/**
 * Проверить валидность конфигурации Supabase
 */
export const validateSupabaseConfig = (config: SupabaseEnvironmentConfig): boolean => {
  if (!config.url || !config.anonKey) {
    return false;
  }

  // Проверяем формат URL
  try {
    const url = new URL(config.url);
    if (!url.hostname.includes('supabase.co') && !url.hostname.includes('localhost')) {
      return false;
    }
  } catch {
    return false;
  }

  // Проверяем формат ключа (должен начинаться с 'eyJ')
  if (!config.anonKey.startsWith('eyJ')) {
    return false;
  }

  return true;
};

/**
 * Настройки по умолчанию для OpenAI
 */
export const defaultOpenAISettings = {
  model: 'gpt-3.5-turbo',
  maxTokens: 500,
  confidenceThreshold: 50,
  autoProcess: false,
};

/**
 * Типы для статусов запросов
 */
export const REQUEST_STATUSES = {
  PENDING: 'pending',
  PROCESSING: 'processing',
  COMPLETED: 'completed',
  FAILED: 'failed',
} as const;

export type RequestStatus = typeof REQUEST_STATUSES[keyof typeof REQUEST_STATUSES];

/**
 * Типы запросов к OpenAI
 */
export const OPENAI_REQUEST_TYPES = {
  LEAD_ANALYSIS: 'lead_analysis',
  EMAIL_CLASSIFICATION: 'email_classification',
  CONTACT_EXTRACTION: 'contact_extraction',
} as const;

export type OpenAIRequestType = typeof OPENAI_REQUEST_TYPES[keyof typeof OPENAI_REQUEST_TYPES];
