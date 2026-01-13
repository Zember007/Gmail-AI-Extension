/**
 * Сервис для работы с Google OAuth 2.0 аутентификацией
 */

export interface AuthToken {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
  scope: string;
}

export interface AuthState {
  isAuthenticated: boolean;
  token: AuthToken | null;
  userEmail: string | null;
}

export class AuthService {
  private static readonly STORAGE_KEY = 'gmail_auth_token';
  private static readonly USER_INFO_KEY = 'gmail_user_info';

  /**
   * Получить токен авторизации из хранилища
   */
  static async getStoredToken(): Promise<AuthToken | null> {
    try {
      const result = await chrome.storage.local.get([this.STORAGE_KEY]);
      return result[this.STORAGE_KEY] || null;
    } catch (error) {
      console.error('Ошибка получения токена из хранилища:', error);
      return null;
    }
  }

  /**
   * Сохранить токен авторизации в хранилище
   */
  static async storeToken(token: AuthToken): Promise<void> {
    try {
      await chrome.storage.local.set({
        [this.STORAGE_KEY]: token
      });
    } catch (error) {
      console.error('Ошибка сохранения токена:', error);
      throw error;
    }
  }

  /**
   * Получить информацию о пользователе из хранилища
   */
  static async getUserInfo(): Promise<{ email: string } | null> {
    try {
      const result = await chrome.storage.local.get([this.USER_INFO_KEY]);
      return result[this.USER_INFO_KEY] || null;
    } catch (error) {
      console.error('Ошибка получения информации о пользователе:', error);
      return null;
    }
  }

  /**
   * Сохранить информацию о пользователе
   */
  static async storeUserInfo(userInfo: { email: string }): Promise<void> {
    try {
      await chrome.storage.local.set({
        [this.USER_INFO_KEY]: userInfo
      });
    } catch (error) {
      console.error('Ошибка сохранения информации о пользователе:', error);
      throw error;
    }
  }

  /**
   * Проверить, действителен ли токен
   */
  static isTokenValid(token: AuthToken): boolean {
    if (!token || !token.access_token) return false;
    
    // Проверяем срок действия токена (с запасом в 5 минут)
    const now = Date.now();
    const tokenExpiry = now + (token.expires_in * 1000);
    const fiveMinutes = 5 * 60 * 1000;
    
    return tokenExpiry > (now + fiveMinutes);
  }

  /**
   * Выполнить авторизацию через Google
   */
  static async authenticate(): Promise<AuthToken> {
    return new Promise((resolve, reject) => {
      chrome.identity.getAuthToken({ interactive: true }, async (token) => {
        if (chrome.runtime.lastError) {
          console.error('Ошибка авторизации:', chrome.runtime.lastError);
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }

        if (!token) {
          reject(new Error('Токен авторизации не получен'));
          return;
        }

        try {
          // Создаем объект токена
          const authToken: AuthToken = {
            access_token: token,
            expires_in: 3600, // 1 час по умолчанию
            token_type: 'Bearer',
            scope: 'https://www.googleapis.com/auth/gmail.readonly'
          };

          // Сохраняем токен
          await this.storeToken(authToken);

          // Пытаемся получить информацию о пользователе
          try {
            const userInfo = await this.fetchUserInfo(token);
            await this.storeUserInfo(userInfo);
          } catch (userInfoError) {
            console.warn('Не удалось получить информацию о пользователе:', userInfoError);
            // Продолжаем без информации о пользователе
            // Можно попробовать получить email из Gmail API позже
          }

          resolve(authToken);
        } catch (error) {
          console.error('Ошибка при сохранении токена:', error);
          reject(error);
        }
      });
    });
  }

  /**
   * Получить информацию о пользователе через Google API
   */
  private static async fetchUserInfo(token: string): Promise<{ email: string }> {
    try {
      // Сначала пробуем получить через userinfo endpoint
      const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        return { email: data.email };
      }

      // Если userinfo не работает, пробуем через Gmail API
      console.log('Userinfo endpoint не доступен, пробуем Gmail API...');
      const gmailResponse = await fetch('https://www.googleapis.com/gmail/v1/users/me/profile', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (gmailResponse.ok) {
        const gmailData = await gmailResponse.json();
        return { email: gmailData.emailAddress };
      }

      throw new Error(`Ошибка получения информации о пользователе: ${response.status}`);
    } catch (error) {
      console.error('Ошибка получения информации о пользователе:', error);
      throw error;
    }
  }

  /**
   * Выйти из системы
   */
  static async logout(): Promise<void> {
    try {
      // Отзываем токен
      const token = await this.getStoredToken();
      if (token) {
        chrome.identity.removeCachedAuthToken({ token: token.access_token });
      }

      // Очищаем хранилище
      await chrome.storage.local.remove([this.STORAGE_KEY, this.USER_INFO_KEY]);
    } catch (error) {
      console.error('Ошибка при выходе из системы:', error);
      throw error;
    }
  }

  /**
   * Получить текущее состояние авторизации
   */
  static async getAuthState(): Promise<AuthState> {
    try {
      const token = await this.getStoredToken();
      let userInfo = await this.getUserInfo();

      if (!token || !this.isTokenValid(token)) {
        return {
          isAuthenticated: false,
          token: null,
          userEmail: null
        };
      }

      // Если у нас нет информации о пользователе, но есть токен, попробуем получить email
      if (!userInfo?.email && token) {
        try {
          userInfo = await this.fetchUserInfo(token.access_token);
          await this.storeUserInfo(userInfo);
        } catch (error) {
          console.warn('Не удалось получить email пользователя:', error);
        }
      }

      return {
        isAuthenticated: true,
        token,
        userEmail: userInfo?.email || null
      };
    } catch (error) {
      console.error('Ошибка получения состояния авторизации:', error);
      return {
        isAuthenticated: false,
        token: null,
        userEmail: null
      };
    }
  }

  /**
   * Обновить токен если необходимо
   */
  static async refreshTokenIfNeeded(): Promise<AuthToken | null> {
    try {
      const token = await this.getStoredToken();
      
      if (!token || this.isTokenValid(token)) {
        return token;
      }

      // Если токен истек, запрашиваем новый
      console.log('Токен истек, запрашиваем новый...');
      return await this.authenticate();
    } catch (error) {
      console.error('Ошибка обновления токена:', error);
      return null;
    }
  }
}
