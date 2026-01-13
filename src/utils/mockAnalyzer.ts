export interface Lead {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  subject: string;
  date: string;
  gmailUrl: string;
}

// Мок функция для имитации AI анализа писем
export function mockAnalyzeEmail(): Promise<Lead[]> {
  return new Promise((resolve) => {
    // Имитируем задержку API вызова
    setTimeout(() => {
      const mockLeads: Lead[] = [
        {
          id: "1",
          name: "Анна Иванова",
          company: "ТехноСтарт ООО",
          email: "anna.ivanova@technostart.ru",
          phone: "+7 (495) 123-45-67",
          subject: "Предложение о сотрудничестве",
          date: "2024-01-15",
          gmailUrl: "https://mail.google.com/mail/u/0/#inbox/18c2f1b2a3456789"
        },
        {
          id: "2", 
          name: "Михаил Петров",
          company: "Инновации Плюс",
          email: "m.petrov@innovations-plus.com",
          phone: "+7 (812) 987-65-43",
          subject: "Заинтересованы в вашем продукте",
          date: "2024-01-14",
          gmailUrl: "https://mail.google.com/mail/u/0/#inbox/18c2f1b2a3456790"
        },
        {
          id: "3",
          name: "Елена Сидорова", 
          company: "Бизнес Решения",
          email: "e.sidorova@business-solutions.ru",
          phone: "+7 (495) 456-78-90",
          subject: "Запрос коммерческого предложения",
          date: "2024-01-13",
          gmailUrl: "https://mail.google.com/mail/u/0/#inbox/18c2f1b2a3456791"
        },
        {
          id: "4",
          name: "Дмитрий Козлов",
          company: "ДиджиталТех",
          email: "d.kozlov@digitaltech.com",
          phone: "+7 (903) 234-56-78",
          subject: "Партнерство в области IT",
          date: "2024-01-12",
          gmailUrl: "https://mail.google.com/mail/u/0/#inbox/18c2f1b2a3456792"
        },
        {
          id: "5",
          name: "Ольга Морозова",
          company: "Консалтинг Групп",
          email: "o.morozova@consulting-group.ru",
          phone: "+7 (495) 678-90-12",
          subject: "Интеграция систем",
          date: "2024-01-11",
          gmailUrl: "https://mail.google.com/mail/u/0/#inbox/18c2f1b2a3456793"
        }
      ];
      
      resolve(mockLeads);
    }, 1000); // 1 секунда задержки
  });
}

// Функция для экспорта в CSV
export function exportToCSV(leads: Lead[]): void {
  const headers = ['Имя', 'Компания', 'Email', 'Телефон', 'Тема письма', 'Дата'];
  const csvContent = [
    headers.join(','),
    ...leads.map(lead => [
      `"${lead.name}"`,
      `"${lead.company}"`, 
      `"${lead.email}"`,
      `"${lead.phone}"`,
      `"${lead.subject}"`,
      `"${lead.date}"`
    ].join(','))
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  link.setAttribute('href', url);
  link.setAttribute('download', `gmail-leads-${new Date().toISOString().split('T')[0]}.csv`);
  link.style.visibility = 'hidden';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
