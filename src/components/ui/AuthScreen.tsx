import { useState, useEffect } from 'react';
import { Button } from './button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './card';
import { SupabaseAuthService, SupabaseAuthState } from '@/lib/auth-supabase';
import { Mail, Loader2, Shield, CheckCircle, Database } from 'lucide-react';

interface AuthScreenProps {
  onAuthSuccess: (authState: SupabaseAuthState) => void;
  onAuthError: (error: string) => void;
}

export function AuthScreen({ onAuthSuccess, onAuthError }: AuthScreenProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    // Инициализируем Supabase Auth при загрузке компонента
    const initializeAuth = async () => {
      try {
        await SupabaseAuthService.initialize();
        
        // Подписываемся на изменения состояния авторизации
        const unsubscribe = SupabaseAuthService.subscribe((authState) => {
          if (authState.isAuthenticated) {
            onAuthSuccess(authState);
          }
        });

        setIsInitializing(false);

        // Cleanup при размонтировании компонента
        return () => unsubscribe();
      } catch (error) {
        console.error('Ошибка инициализации Supabase Auth:', error);
        onAuthError('Ошибка инициализации системы авторизации');
        setIsInitializing(false);
      }
    };

    initializeAuth();
  }, [onAuthSuccess, onAuthError]);

  const handleAuthenticate = async () => {
    setIsLoading(true);
    
    try {
      await SupabaseAuthService.signInWithGoogle();
      // Состояние обновится автоматически через подписку
    } catch (error) {
      console.error('Ошибка авторизации:', error);
      onAuthError(error instanceof Error ? error.message : 'Произошла ошибка при авторизации');
      setIsLoading(false);
    }
  };

  if (isInitializing) {
    return (
      <div className="w-96 bg-white">
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4">
          <div className="flex items-center gap-3">
            <div className="bg-white p-2 rounded-lg">
              <Database className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <h1 className="text-lg font-bold">Gmail AI Leads</h1>
              <p className="text-sm text-blue-100">Инициализация...</p>
            </div>
          </div>
        </div>
        <div className="p-6 text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-600" />
          <p className="text-gray-600">Подключение к базе данных...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-96 bg-white">
      {/* Заголовок */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4">
        <div className="flex items-center gap-3">
          <div className="bg-white p-2 rounded-lg">
            <Mail className="h-6 w-6 text-blue-600" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Gmail AI Leads</h1>
            <p className="text-sm text-blue-100">Коллектор лидов</p>
          </div>
        </div>
      </div>

      {/* Контент авторизации */}
      <div className="p-6">
        <Card className="border-0 shadow-none">
          <CardHeader className="text-center pb-6">
            <div className="mx-auto mb-4 p-3 bg-blue-50 rounded-full w-fit">
              <Shield className="h-8 w-8 text-blue-600" />
            </div>
            <CardTitle className="text-xl">Добро пожаловать!</CardTitle>
            <CardDescription className="text-sm text-gray-600">
              Для начала работы необходимо авторизоваться через Google Account
            </CardDescription>
          </CardHeader>
          
          <CardContent className="space-y-4">
            {/* Информация о разрешениях */}
            <div className="bg-gray-50 rounded-lg p-4 space-y-3">
              <h3 className="font-semibold text-sm text-gray-800">
                Расширению потребуется доступ к:
              </h3>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                  <span>Чтению ваших писем Gmail (только для анализа)</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                  <span>Базовой информации аккаунта (email)</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                  <span>Сохранению данных в облачной базе данных</span>
                </div>
              </div>
            </div>

            {/* Кнопка авторизации */}
            <Button 
              onClick={handleAuthenticate}
              disabled={isLoading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white"
              size="lg"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Авторизация...
                </>
              ) : (
                <>
                  <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24">
                    <path
                      fill="currentColor"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="currentColor"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  Войти через Google
                </>
              )}
            </Button>

            {/* Примечание о безопасности */}
            <p className="text-xs text-gray-500 text-center leading-relaxed">
              Мы используем официальный Google OAuth 2.0 для безопасной авторизации. 
              Ваши данные защищены и не передаются третьим лицам.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Футер */}
      <div className="border-t border-gray-200 p-3 bg-gray-50">
        <div className="flex items-center justify-center gap-1 text-xs text-gray-500">
          <Shield className="h-3 w-3" />
          <span>Безопасная авторизация</span>
        </div>
      </div>
    </div>
  );
}
