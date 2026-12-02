# 🔑 CORS POST Fix - Quick Guide

## ✅ What Changed

Both frontend (`script.js`) and backend (`google-apps-script.gs`) were updated to use **URL-encoded form data** instead of JSON for POST requests.

### Why This Works
- `application/x-www-form-urlencoded` doesn't trigger CORS preflight (OPTIONS request)
- Google Apps Script handles this format natively
- Works with **OR WITHOUT** CORS extension!

---

## 📋 What You Need To Do

### 1️⃣ Update Your Google Apps Script Project

Go to **https://script.google.com** → Open your project → Replace ALL code with content from `google-apps-script.gs`

### 2️⃣ Save & Create NEW Deployment

```
File → Save (Ctrl+S)

Deploy → New Deployment → Web App
Execute as: Me
Who has access: Anyone
→ Deploy
```

**⚠️ Important:** Copy the **NEW Web App URL** (different from old one!)

### 3️⃣ Update Frontend URL

In `script.js` (line ~7), replace with your new URL:

```javascript
API_URL: 'https://script.google.com/macros/s/NEW_DEPLOYMENT_URL/exec',
```

### 4️⃣ Hard Refresh Browser

Open `http://localhost:3000` and press **`Ctrl + Shift + R`**

---

## 🧪 Test Now

1. **Plans should load** from Google Sheets ✅
2. **Fill out the registration form**
3. **Click "Register & Pay"**
4. Should show payment redirect! ✅

---

## 💡 CORS Extension Status

| Scenario | Before (JSON POST) | After (URL-encoded) |
|----------|-------------------|---------------------|
| CORS enabled | ❌ POST blocked by preflight | ✅ Works perfectly |
| CORS disabled | ✅ Works | ✅ Works |

**You don't NEED the CORS extension anymore!** But you can still use it if preferred.

---

## 📝 Technical Details

### Frontend (script.js)
```javascript
const bodyData = new URLSearchParams();
bodyData.append('action', 'registerMember');
// ... append all fields

fetch(uploadUrl, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded'
  },
  body: bodyData.toString()
});
```

### Backend (google-apps-script.gs)
```javascript
function parseFormData(e) {
  var formData = {};
  var rawData = e.postData.contents;
  var pairs = rawData.split('&');
  
  for (var i = 0; i < pairs.length; i++) {
    var pair = pairs[i];
    if (pair.indexOf('=') !== -1) {
      var kv = pair.split('=');
      formData[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1]);
    }
  }
  return formData;
}
```

---

## 🎉 That's It!

Your registration form should now work perfectly with CORS enabled or disabled!
