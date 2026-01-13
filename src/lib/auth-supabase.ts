/**
 * Новый сервис авторизации через Supabase
 */

import { User, Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { getSupabaseConfig } from '../config/supabase.config';

export interface SupabaseAuthState {
  isAuthenticated: boolean;
  user: User | null;
  session: Session | null;
  isLoading: boolean;
}

export class SupabaseAuthService {
  private static authState: SupabaseAuthState = {
    isAuthenticated: false,
    user: null,
    session: null,
    isLoading: true,
  };

  private static listeners: Array<(state: SupabaseAuthState) => void> = [];

  /**
   * Инициализация сервиса авторизации
   */
  static async initialize(): Promise<void> {
    try {
      console.log('Начинаем инициализацию SupabaseAuthService...');
      
      // Получаем конфигурацию Supabase
      let config;
      try {
        config = await getSupabaseConfig();
        console.log('Конфигурация получена:', {
          url: config.url,
          anonKeyLength: config.anonKey.length
        });
      } catch (configError) {
        console.error('Ошибка получения конфигурации Supabase:', configError);
        throw new Error(`Не удалось получить конфигурацию Supabase: ${configError instanceof Error ? configError.message : 'Неизвестная ошибка'}`);
      }
      
      // Инициализируем Supabase клиент
      try {
        console.log('Инициализируем Supabase клиент...');
        await supabase.initialize(config);
        console.log('Supabase клиент инициализирован');
      } catch (clientError) {
        console.error('Ошибка создания Supabase клиента:', clientError);
        throw new Error(`Не удалось инициализировать Supabase клиент: ${clientError instanceof Error ? clientError.message : 'Неизвестная ошибка'}`);
      }

      // Проверяем текущую сессию
      try {
        console.log('Проверяем текущую сессию...');
        await this.checkCurrentSession();
      } catch (sessionError) {
        console.warn('Предупреждение при проверке сессии:', sessionError);
        // Не прерываем инициализацию из-за проблем с сессией
        this.updateAuthState({
          isAuthenticated: false,
          user: null,
          session: null,
          isLoading: false,
        });
      }

      // Слушаем изменения состояния авторизации
      try {
        console.log('Настраиваем слушатель авторизации...');
        this.setupAuthListener();
      } catch (listenerError) {
        console.warn('Предупреждение при настройке слушателя:', listenerError);
        // Продолжаем работу без слушателя
      }
      
      console.log('SupabaseAuthService инициализирован успешно');
    } catch (error) {
      console.error('Ошибка инициализации SupabaseAuthService:', error);
      this.updateAuthState({
        isAuthenticated: false,
        user: null,
        session: null,
        isLoading: false,
      });
      
      // Создаем более информативное сообщение об ошибке
      let errorMessage = 'Ошибка инициализации Supabase';
      if (error instanceof Error) {
        if (error.message.includes('headers')) {
          errorMessage = 'Проблема с настройкой сетевых заголовков. Попробуйте перезагрузить расширение.';
        } else if (error.message.includes('URL')) {
          errorMessage = 'Неверный URL Supabase. Проверьте настройки.';
        } else if (error.message.includes('ключ')) {
          errorMessage = 'Неверный ключ Supabase. Проверьте настройки.';
        } else {
          errorMessage = `Ошибка инициализации: ${error.message}`;
        }
      }
      
      throw new Error(errorMessage);
    }
  }

  /**
   * Проверить текущую сессию
   */
  private static async checkCurrentSession(): Promise<void> {
    try {
      const session = await supabase.getCurrentSession();
      const user = session?.user || null;

      this.updateAuthState({
        isAuthenticated: !!session,
        user,
        session,
        isLoading: false,
      });

      // Если пользователь авторизован, обновляем/создаем профиль
      if (user) {
        await this.ensureUserProfile(user);
      }
    } catch (error) {
      console.error('Ошибка проверки сессии:', error);
      this.updateAuthState({
        isAuthenticated: false,
        user: null,
        session: null,
        isLoading: false,
      });
    }
  }

  /**
   * Настройка слушателя изменений авторизации
   */
  private static setupAuthListener(): void {
    try {
      const client = supabase.getClient();
      
      client.auth.onAuthStateChange(async (event, session) => {
        try {
          console.log('Auth state changed:', event, session?.user?.email);
          
          const user = session?.user || null;

          this.updateAuthState({
            isAuthenticated: !!session,
            user,
            session,
            isLoading: false,
          });

          // Обрабатываем различные события
          switch (event) {
            case 'SIGNED_IN':
              if (user) {
                await this.ensureUserProfile(user);
              }
              break;
            case 'SIGNED_OUT':
              await this.clearLocalData();
              break;
            case 'TOKEN_REFRESHED':
              console.log('Токен обновлен');
              break;
          }
        } catch (eventError) {
          console.error('Ошибка в обработчике изменения состояния авторизации:', eventError);
        }
      });
    } catch (setupError) {
      console.error('Ошибка настройки слушателя авторизации:', setupError);
      throw setupError;
    }
  }

  /**
   * Обеспечить создание/обновление профиля пользователя
   */
  private static async ensureUserProfile(user: User): Promise<void> {
    try {
      await supabase.upsertUserProfile(user);
      console.log('Профиль пользователя обновлен');
    } catch (error) {
      console.error('Ошибка обновления профиля пользователя:', error);
    }
  }

  /**
   * Обновить состояние авторизации и уведомить слушателей
   */
  private static updateAuthState(newState: Partial<SupabaseAuthState>): void {
    this.authState = { ...this.authState, ...newState };
    this.listeners.forEach(listener => listener(this.authState));
  }

  /**
   * Авторизация через Google
   */
  static async signInWithGoogle(): Promise<void> {
    try {
      this.updateAuthState({ isLoading: true });

      const { error } = await supabase.signInWithGoogle();
      
      if (error) {
        throw error;
      }

      // Состояние обновится автоматически через onAuthStateChange
    } catch (error) {
      console.error('Ошибка авторизации через Google:', error);
      this.updateAuthState({
        isAuthenticated: false,
        user: null,
        session: null,
        isLoading: false,
      });
      throw error;
    }
  }

  /**
   * Выход из системы
   */
  static async signOut(): Promise<void> {
    try {
      this.updateAuthState({ isLoading: true });

      const { error } = await supabase.signOut();
      
      if (error) {
        throw error;
      }

      // Состояние обновится автоматически через onAuthStateChange
    } catch (error) {
      console.error('Ошибка выхода из системы:', error);
      throw error;
    }
  }

  /**
   * Очистить локальные данные
   */
  private static async clearLocalData(): Promise<void> {
    try {
      // Очищаем другие локальные данные если необходимо
      await chrome.storage.local.remove([
        'gmail_auth_token',
        'gmail_user_info',
        'openai_config',
      ]);
    } catch (error) {
      console.error('Ошибка очистки локальных данных:', error);
    }
  }

  /**
   * Получить текущее состояние авторизации
   */
  static getAuthState(): SupabaseAuthState {
    return { ...this.authState };
  }

  /**
   * Подписаться на изменения состояния авторизации
   */
  static subscribe(listener: (state: SupabaseAuthState) => void): () => void {
    this.listeners.push(listener);
    
    // Немедленно вызываем listener с текущим состоянием
    listener(this.authState);
    
    // Возвращаем функцию отписки
    return () => {
      const index = this.listeners.indexOf(listener);
      if (index > -1) {
        this.listeners.splice(index, 1);
      }
    };
  }

  /**
   * Проверить, авторизован ли пользователь
   */
  static isAuthenticated(): boolean {
    return this.authState.isAuthenticated;
  }

  /**
   * Получить текущего пользователя
   */
  static getCurrentUser(): User | null {
    return this.authState.user;
  }

  /**
   * Получить текущую сессию
   */
  static getCurrentSession(): Session | null {
    return this.authState.session;
  }

  /**
   * Получить email пользователя
   */
  static getUserEmail(): string | null {
    return this.authState.user?.email || null;
  }

  /**
   * Получить имя пользователя
   */
  static getUserName(): string | null {
    const user = this.authState.user;
    return user?.user_metadata?.full_name || 
           user?.user_metadata?.name || 
           user?.email?.split('@')[0] || 
           null;
  }

  /**
   * Получить аватар пользователя
   */
  static getUserAvatar(): string | null {
    const user = this.authState.user;
    return user?.user_metadata?.avatar_url || 
           user?.user_metadata?.picture || 
           null;
  }

  /**
   * Обновить токен если необходимо
   */
  static async refreshSession(): Promise<Session | null> {
    try {
      const client = supabase.getClient();
      const { data, error } = await client.auth.refreshSession();
      
      if (error) {
        throw error;
      }

      return data.session;
    } catch (error) {
      console.error('Ошибка обновления сессии:', error);
      return null;
    }
  }

  /**
   * Проверить, является ли пользователь новым
   */
  static isNewUser(): boolean {
    const user = this.authState.user;
    if (!user) return false;

    const createdAt = new Date(user.created_at);
    const now = new Date();
    const diffInMinutes = (now.getTime() - createdAt.getTime()) / (1000 * 60);
    
    // Считаем пользователя новым если прошло менее 5 минут с момента регистрации
    return diffInMinutes < 5;
  }
}
