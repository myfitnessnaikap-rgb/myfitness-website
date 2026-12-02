# 🔑 Quick Setup: CORS Proxy API Key (30 Seconds)

## Why You Need This
When testing locally (`localhost`), browsers block requests to Google Apps Script due to CORS security. The CORS proxy fixes this.

## Steps

### 1️⃣ Get FREE API Key
1. Go to: **https://corsproxy.io/**
2. Click **"Get API Key"** (it's free, no sign-up needed)
3. Copy your API key (looks like: `abc123def456...`)

### 2️⃣ Add Your API Key
Open these files and replace `YOUR_FREE_API_KEY_HERE`:

**File: `script.js`** (line ~13)
```javascript
CORS_API_KEY: 'YOUR_FREE_API_KEY_HERE',  // ← Replace with your key
```

**File: `test.html`** (line ~6)
```javascript
const CORS_API_KEY = 'YOUR_FREE_API_KEY_HERE'; // ← Replace with your key
```

### 3️⃣ Test It
- Refresh your browser at `http://localhost:3000`
- Plans should now load from Google Sheets ✅
- Form submission will work ✅

---

## 🎉 That's It!
Your site is now fully functional with the real backend!

---

## 💡 Alternative (No API Key Needed)

If you don't want to use an API key, you can:

### Option A: Enable Mock Mode (for testing only)
In `script.js`, change:
```javascript
MOCK_MODE: false,  // ← Change to true
```
This uses sample data and simulates registration without the backend.

### Option B: Deploy to GitHub Pages First (Production)
When you deploy to GitHub Pages, CORS won't be an issue anymore! You can remove the proxy entirely.

---

## 📋 Checklist After Adding API Key

- [ ] Got API key from https://corsproxy.io/
- [ ] Updated `script.js` with your key
- [ ] Updated `test.html` with your key
- [ ] Refreshed browser at `http://localhost:3000`
- [ ] Plans loaded from Google Sheets (check console)
- [ ] Form submission works

---

## 🆘 Troubleshooting

**Still getting CORS error?**
- Make sure you replaced BOTH files (`script.js` AND `test.html`)
- Hard refresh browser: `Ctrl+Shift+R` (Windows) or `Cmd+Shift+R` (Mac)
- Check console for detailed error messages

**Plans not loading from Google Sheets?**
- Verify your Google Apps Script deployment is set to "Anyone"
- Check that your Plans sheet has data
- Console should show: `✅ Plans loaded from Google Sheets`
