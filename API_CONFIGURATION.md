# Owner Panel API Configuration

## Overview

The Owner Panel connects directly to the backend API running on `http://localhost:3000`. This approach is simple and reliable - the owner panel on port 3004 makes direct HTTP requests to the backend on port 3000.

## Configuration

### Environment Variables (`.env`):

```bash
REACT_APP_API_URL=http://localhost:3000/api
```

### API Base URL (`src/services/api.js`):

```javascript
const API_BASE_URL =
  process.env.REACT_APP_API_URL || "http://localhost:3000/api";
```

## How It Works

### Development Mode (npm start)

**Owner Panel**: Runs on `http://localhost:3004`
**Backend API**: Runs on `http://localhost:3000`

**Request Flow**:

```
Owner Panel (localhost:3004)
  ↓ makes direct request to
  ↓
Backend API (localhost:3000/api/auth/login)
  ↓ processes request with CORS enabled for localhost:3004
  ↓
Owner Panel receives response
```

### Production Mode (npm run build)

**Owner Panel**: Static files served from your domain
**Backend API**: Runs on production server

**Configuration**: Set `REACT_APP_API_URL` to your production API:

```bash
REACT_APP_API_URL=https://api.yourcompany.com/api
```

## CORS Configuration

The backend (`server.js`) is already configured to allow requests from `localhost:3004`:

```javascript
cors({
  origin: ["http://localhost:3000", "http://localhost:3001", ..., "http://localhost:3004", ...]
})
```

This enables the owner panel to make direct requests without CORS issues.

## Testing the Configuration

### 1. Start Backend:

```bash
cd /Applications/A_B_TAXI/backend
npm start
# Backend should run on localhost:3000
```

### 2. Start Owner Panel:

```bash
cd /Applications/A_B_TAXI/frontend/owner-panel
npm start
# Owner panel should run on localhost:3004
```

### 3. Check Console Output:

When the app starts, you should see:

```
🔧 API Base URL: http://localhost:3000/api
```

### 4. Check Network Tab:

- Open Browser DevTools → Network tab
- Login with: `owner@testcompany.com` / `password123`
- Request URL should show: `http://localhost:3000/api/auth/login`
- Status should be: `200 OK`

### 5. Verify Success:

- ✅ Login succeeds without CORS errors
- ✅ Dashboard loads with data
- ✅ All API calls work correctly

## Troubleshooting

### Issue: CORS errors

**Symptoms**:

- Console shows: `Access to XMLHttpRequest blocked by CORS policy`
- Network tab shows requests failing

**Fix**:

1. Ensure backend is running: `cd backend && npm start`
2. Check backend console shows: "Server running on port 3000"
3. Verify CORS is enabled in `backend/server.js` for localhost:3004
4. Clear browser cache and hard reload (Cmd+Shift+R)

### Issue: Connection refused

**Symptoms**:

- Console shows: `ERR_CONNECTION_REFUSED`
- Network tab shows requests to localhost:3000 failing

**Fix**:

1. Backend is not running - start it with `npm start` in backend folder
2. Backend crashed - check backend console for errors
3. Wrong port - verify backend is on port 3000

### Issue: Changes not applying

**Symptoms**:

- Updated `.env` but still using old URL
- Console shows wrong API Base URL

**Fix**:

1. Stop the dev server (Ctrl+C)
2. Restart: `npm start`
3. Hard reload browser (Cmd+Shift+R)
4. Check console for `🔧 API Base URL:` to verify

## Summary

**Simple Direct Connection Approach:**

- Owner Panel (port 3004) → Backend API (port 3000)
- Uses `REACT_APP_API_URL` environment variable
- Falls back to `http://localhost:3000/api` if not set
- Backend has CORS enabled for localhost:3004
- No proxy configuration needed
- Works the same in development and production (just change the URL)

---

**Last Updated**: 8 October 2025
