
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ExternalLink, Mail, Phone, Building2, User } from 'lucide-react';
import { Lead } from '@/utils/mockAnalyzer';

interface LeadCardProps {
  lead: Lead;
}

export function LeadCard({ lead }: LeadCardProps) {
  const handleOpenInGmail = () => {
    chrome.tabs.create({ url: lead.gmailUrl });
  };

  return (
    <Card className="w-full mb-3 hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="space-y-3">
          {/* Заголовок с именем и компанией */}
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-blue-600" />
                <h3 className="font-semibold text-gray-900">{lead.name}</h3>
              </div>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-gray-500" />
                <span className="text-sm text-gray-600">{lead.company}</span>
              </div>
            </div>
            <Button
              onClick={handleOpenInGmail}
              size="sm"
              variant="outline"
              className="flex items-center gap-1"
            >
              <ExternalLink className="h-3 w-3" />
              Gmail
            </Button>
          </div>

          {/* Контактная информация */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-green-600" />
              <a 
                href={`mailto:${lead.email}`}
                className="text-sm text-blue-600 hover:underline"
              >
                {lead.email}
              </a>
            </div>
            
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-orange-600" />
              <a 
                href={`tel:${lead.phone}`}
                className="text-sm text-gray-700 hover:text-blue-600"
              >
                {lead.phone}
              </a>
            </div>
          </div>

          {/* Тема письма и дата */}
          <div className="pt-2 border-t border-gray-100">
            <p className="text-sm text-gray-800 font-medium mb-1">
              {lead.subject}
            </p>
            <p className="text-xs text-gray-500">
              {new Date(lead.date).toLocaleDateString('ru-RU', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
              })}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
