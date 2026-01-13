import { useState, useEffect } from 'react';
import { Button } from './button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './card';
import { getSupabaseClient, signInWithGoogle, getCurrentUser, getCurrentSession } from '@/lib/supabase-simple';
import { Mail, Loader2, Shield, CheckCircle, Database } from 'lucide-react';

interface AuthScreenSimpleProps {
  onAuthSuccess: (user: any) => void;
  onAuthError: (error: string) => void;
}

export function AuthScreenSimple({ onAuthSuccess, onAuthError }: AuthScreenSimpleProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    // Инициализируем Supabase Auth при загрузке компонента
    const initializeAuth = async () => {
      try {
        console.log('Инициализируем простой Supabase клиент...');
        
        // Получаем клиент (он создастся автоматически)
        const client = getSupabaseClient();
        
        // Проверяем текущую сессию
        const session = await getCurrentSession();
        const user = await getCurrentUser();
        
        console.log('Текущая сессия:', { hasSession: !!session, hasUser: !!user });
        
        if (user) {
          console.log('Пользователь уже авторизован:', user.email);
          onAuthSuccess(user);
        }
        
        setIsInitializing(false);
        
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
      console.log('Начинаем авторизацию через Google...');
      const { error } = await signInWithGoogle();
      
      if (error) {
        throw error;
      }
      
      console.log('Авторизация инициирована успешно');
      // Состояние обновится автоматически через проверку сессии
      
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
            <CardDescription className="text-gray-600">
              Войдите в систему для анализа писем и поиска лидов
            </CardDescription>
          </CardHeader>
          
          <CardContent className="space-y-4">
            <Button
              onClick={handleAuthenticate}
              disabled={isLoading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Подключение...
                </>
              ) : (
                <>
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Войти через Google
                </>
              )}
            </Button>
            
            <div className="text-center text-xs text-gray-500">
              <p>Безопасная авторизация через Google</p>
              <p>Доступ к Gmail для анализа писем</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
