# Gmail AI Leads Collector

Chrome extension for automatic collection and analysis of leads from Gmail using artificial intelligence.

## 🚀 Quick Start

### Installation and Setup

1. **Clone the repository and install dependencies:**
```bash
git clone <repository-url>
cd ExtantionGmail
npm install
```

2. **Build the project:**
```bash
npm run build
```

3. **Install in Chrome:**
   - Open `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select the `dist` folder

4. **Test the extension:**
   - Click on the extension icon in the toolbar
   - A popup with the Gmail AI Leads Collector interface will open

## 🎯 Features

- **Automatic email analysis** - AI analyzes incoming emails and extracts contact information
- **User-friendly interface** - Minimalist popup with lead cards
- **Search and filtering** - Quick search across all lead fields
- **CSV export** - Export found leads for further work
- **Gmail integration** - Direct links to open emails in Gmail

## 🛠 Technologies

- **React 18** + **TypeScript** - modern frontend
- **TailwindCSS** - fast styling
- **shadcn/ui** - beautiful components
- **Chrome Extension Manifest V3** - latest API version
- **Vite** - fast build

## 📦 Project Structure

```
├── manifest.json              # Chrome extension manifest
├── src/
│   ├── popup/
│   │   ├── popup.html        # HTML for popup
│   │   ├── main.tsx          # React entry point
│   │   ├── index.tsx         # Main popup component
│   │   └── LeadCard.tsx      # Lead card component
│   ├── components/ui/        # shadcn/ui components
│   ├── utils/
│   │   └── mockAnalyzer.ts   # Mock functions for AI analysis
│   ├── styles/
│   │   └── globals.css       # Global styles
│   ├── content.ts            # Content script
│   └── background.ts         # Background script
├── icons/                    # Extension icons
└── dist/                     # Built extension
```

## 🎨 UI/UX

- **Minimalist design** - white background, shadows, rounded cards
- **Logo** - email icon + "Gmail AI Leads" text
- **Lead cards** contain:
  - Name and company
  - Email and phone
  - Email subject and date
  - "Open in Gmail" button
- **Search** across all lead fields
- **Export** to CSV format
- **Footer** "Powered by AI"

## 🔧 Development

### Available Commands

```bash
npm run dev          # Development mode
npm run build        # Production build
npm run build:watch  # Build with auto-rebuild
npm run clean        # Clean dist folder
npm run rebuild      # Clean and rebuild
npm run type-check   # TypeScript type checking
```

### Rebuild After Changes

```bash
npm run build
```

After rebuilding, refresh the extension in `chrome://extensions/` (click "Reload")

### Debugging

- Open DevTools for popup: right-click on popup → "Inspect"
- Check the console for errors

## 📝 Testing Features

### Lead Search
- Enter text in the search field
- Results are filtered across all fields (name, company, email, phone, subject)

### Data Refresh
- Click the "Refresh" button
- A loading indicator will appear
- New mock data will load after 1 second

### CSV Export
- Click the "Export CSV" button
- File will automatically download with the name `gmail-leads-YYYY-MM-DD.csv`

### Open in Gmail
- Click the "Gmail" button on any lead card
- A new tab will open with Gmail (mock link)

## 🔮 Roadmap

- [x] Real Gmail API integration
- [x] AI service integration for email analysis (OpenAI)
- [ ] Lead filtering settings
- [ ] Dark theme
- [ ] Localization
- [ ] New lead notifications
- [ ] CRM system integration
- [ ] Batch processing of large email volumes
- [ ] Analytics and reports

## 🚨 Setup Before Use

### 1. Google OAuth Setup
Follow the instructions in the `SETUP_OAUTH.md` file to set up Google OAuth 2.0.

**Important**: Replace `YOUR_GOOGLE_CLIENT_ID` in `manifest.json` with your actual Client ID.

### 2. OpenAI API Key
1. Get an API key at [platform.openai.com](https://platform.openai.com/api-keys)
2. Enter it in the extension settings on first launch

## ⚠️ Important Notes

1. **OAuth setup**: Google OAuth must be configured before use
2. **OpenAI API**: A valid API key is required for email analysis
3. **Cost**: OpenAI API is paid (~$0.10-0.50 per 100 emails)
4. **Security**: All data is processed locally, API key is stored in the browser
5. **Limits**: Gmail API and OpenAI API limits are respected

## 🐛 Troubleshooting

### Extension Won't Load
- Check that all files are in the `dist/` folder
- Make sure manifest.json is correct
- Check the console for errors

### Popup Won't Open
- Check DevTools popup for JavaScript errors
- Make sure all dependencies are installed

### Styles Not Applied
- Check that TailwindCSS is properly configured
- Make sure globals.css is included

## 📄 License

MIT License
