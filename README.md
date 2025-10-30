# 🏢 Owner Panel - Taxi Management System

Company owner dashboard for managing fleet, drivers, zones, and pricing.

## 🚀 Quick Start

### Prerequisites

- Node.js 16+ and npm
- Backend API running on port 3000
- Google Maps API key (for zone management)

### Installation

```bash
cd /Applications/A_B_TAXI/frontend/owner-panel
npm install --legacy-peer-deps
```

### Environment Setup

1. Copy `.env.example` to `.env` (or create `.env`):

```bash
cp .env.example .env
```

2. Configure environment variables:

```env
# API Configuration
REACT_APP_API_URL=http://localhost:3000/api
NODE_ENV=development

# Google Maps API Key (REQUIRED for zone management)
# Get your key from: https://console.cloud.google.com/google/maps-apis
REACT_APP_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here
```

### Get Google Maps API Key

See detailed instructions in `/Applications/A_B_TAXI/docs/GOOGLE_MAPS_SETUP.md`

**Quick Steps:**

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project
3. Enable: Maps JavaScript API, Places API, Geocoding API
4. Create credentials → API Key
5. Copy the key to your `.env` file

### Run Development Server

```bash
npm run dev
# or
PORT=3004 REACT_APP_API_URL=http://localhost:3000/api npm start
```

The app will open at `http://localhost:3004`

## 📋 Features

### ✅ Dashboard

- Fleet overview with live statistics
- Driver status monitoring
- Revenue and ride analytics
- Recent activity feed

### ✅ Fleet Management

- Vehicle inventory management
- Real-time GPS tracking
- Maintenance scheduling
- Document management

### ✅ Driver Management

- Driver profiles and verification
- Performance tracking
- Document compliance
- Work hours and shifts

### ✅ Zone & Pricing Management (NEW! 🎉)

- **Interactive Google Maps Integration**
- Draw service zones (circles, rectangles, polygons)
- Zone templates for quick setup
- Time-based pricing rules
- Vehicle type pricing matrix
- Peak hour surge pricing
- Airport and special area rates

### ✅ Ride Management

- Real-time ride monitoring
- Ride history and details
- Customer support tools
- Dispatch management

### ✅ Reports & Analytics

- Financial reports
- Driver performance metrics
- Fleet utilization
- Customer insights

## 🗺️ Zone Management - New Flow

### Quick Create

1. Click **"Draw Zone"** button
2. Use drawing tools (circle, rectangle, polygon)
3. Configure zone details in left panel
4. Click **"Save Zone"**

### Template-Based

1. Click **"Use Template"** button
2. Select from predefined templates:
   - City Center
   - Airport Zone
   - Business District
   - Residential Area
   - Suburb
3. Customize on map
4. Save

### Features

- ✨ Google Maps with satellite view
- ✨ Real-time drawing with color preview
- ✨ See existing zones while drawing
- ✨ Current location button
- ✨ Editable zones with drag points
- ✨ Built-in instructions

## 🔐 Test Accounts

Use these credentials from the seed file:

```
# NYC - Elite City Taxi
Email: owner@elitecitytaxi.com
Password: password123

# LA - Metro Rides
Email: owner@metrorides.com
Password: password123

# Chicago - City Taxi
Email: owner@citytaxi.com
Password: password123
```

## 🛠️ Development

### Project Structure

```
src/
├── components/
│   ├── ui/                    # Reusable UI components
│   ├── ZoneManagement/        # Zone drawing & management
│   │   ├── GoogleMapDrawing.js    # Google Maps integration
│   │   ├── ZoneCard.js            # Zone display card
│   │   └── ZoneTemplates.js       # Template selector
│   ├── PricingManagement/     # Pricing rules & wizard
│   │   ├── PricingWizard.js       # Multi-step pricing setup
│   │   ├── PricingMatrix.js       # Grid view of all pricing
│   │   └── PricingTemplates.js    # Pricing templates
│   └── FleetManagement/       # Fleet components
├── pages/
│   ├── Dashboard.js           # Main dashboard
│   ├── Zones.js               # Zone & pricing management
│   ├── Fleet.js               # Fleet overview
│   ├── Drivers.js             # Driver management
│   └── Rides.js               # Ride history
├── services/
│   └── api.js                 # API client
├── contexts/                  # React contexts
└── App.js                     # Main app component
```

### Available Scripts

```bash
# Development server (port 3004)
npm run dev

# Production build
npm run build

# Run tests
npm test

# Run tests with coverage
npm test -- --coverage
```

### Code Quality

```bash
# Format code
npm run format

# Lint code
npm run lint

# Fix linting issues
npm run lint:fix
```

## 🧪 Testing

### Run Tests

```bash
npm test
```

### Test Coverage

```bash
npm test -- --coverage
```

### E2E Testing (Coming Soon)

Planned Cypress integration for end-to-end testing.

## 📦 Dependencies

### Core

- **React 18** - UI framework
- **React Router 6** - Navigation
- **Axios** - HTTP client
- **Tailwind CSS** - Styling

### Maps & Drawing

- **@react-google-maps/api** - Google Maps integration
- **@heroicons/react** - Icon library

### UI & UX

- **react-hot-toast** - Toast notifications
- **recharts** - Charts and graphs
- **date-fns** - Date utilities

## 🚨 Troubleshooting

### Map Not Loading

```
Error: Google Maps API key not configured
Solution: Add REACT_APP_GOOGLE_MAPS_API_KEY to .env file
```

### Port Already in Use

```bash
# Kill process on port 3004
lsof -ti:3004 | xargs kill -9

# Or use different port
PORT=3005 npm run dev
```

### API Connection Issues

```
Solution: Ensure backend is running on http://localhost:3000
Check proxy setting in package.json
```

### Drawing Tools Not Appearing

```
Solution: Verify Google Maps APIs are enabled:
- Maps JavaScript API ✅
- Drawing Library (included)
- Places API (optional)
```

## 🔄 Updating

```bash
# Update all dependencies
npm update

# Update specific package
npm update @react-google-maps/api

# Check for outdated packages
npm outdated
```

## 📝 Environment Variables

| Variable                        | Description             | Default                     | Required        |
| ------------------------------- | ----------------------- | --------------------------- | --------------- |
| `REACT_APP_API_URL`             | Backend API URL         | `http://localhost:3000/api` | Yes             |
| `REACT_APP_GOOGLE_MAPS_API_KEY` | Google Maps API key     | -                           | Yes (for zones) |
| `NODE_ENV`                      | Environment             | `development`               | No              |
| `PORT`                          | Development server port | `3004`                      | No              |

## 🚀 Deployment

### Build for Production

```bash
npm run build
```

The optimized build will be in the `build/` directory.

### Deploy to Nginx

```bash
# Copy build files
cp -r build/* /var/www/owner-panel/

# Nginx config
location / {
  root /var/www/owner-panel;
  try_files $uri /index.html;
}

location /api {
  proxy_pass http://localhost:3000/api;
}
```

### Environment-Specific Builds

```bash
# Staging
REACT_APP_API_URL=https://staging-api.example.com npm run build

# Production
REACT_APP_API_URL=https://api.example.com npm run build
```

## 🔗 Related Documentation

- [Backend API Documentation](/Applications/A_B_TAXI/backend/README.md)
- [Google Maps Setup Guide](/Applications/A_B_TAXI/docs/GOOGLE_MAPS_SETUP.md)
- [Database Schema](/Applications/A_B_TAXI/backend/prisma/schema.prisma)
- [Seed Data](/Applications/A_B_TAXI/docs/DATABASE_SEED_CREDENTIALS.md)

## 🤝 Contributing

1. Create a feature branch
2. Make your changes
3. Run tests: `npm test`
4. Create a pull request

## 📄 License

Proprietary - AB Taxi System

---

**Need Help?**

- Check `/Applications/A_B_TAXI/docs/` for detailed documentation
- Review browser console for error messages
- Ensure backend API is running and accessible
