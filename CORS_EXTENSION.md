# 🔑 CORS Extension Setup (Simple Alternative)

## Why You Need This
When testing locally (`localhost`), browsers block requests to Google Apps Script due to CORS security policies. Installing a browser extension disables these restrictions for local development.

---

## 📦 Recommended Extensions (Pick ONE)

### Chrome / Edge
| Extension | Link |
|-----------|------|
| **CORS Unblock** | [Install](https://chromewebstore.google.com/detail/cors-unblock/zhijlllanpgfkgeghmjeklchdfaodkainm) |
| **Allow CORS** | [Install](https://chromewebstore.google.com/search?q=allow%20cors) |

### Firefox
| Extension | Link |
|-----------|------|
| **Allow CORS** | [Install](https://addons.mozilla.org/en-US/firefox/addon/allow-cors/) |
| **Enable CORS** | [Install](https://addons.mozilla.org/en-US/firefox/addon/enable-cors/) |

### Safari
- Go to **Develop → Disable Local Cross-Origin Restrictions** (in menu bar)

---

## 🚀 Quick Start

1. **Install** one extension from above
2. **Enable** it (click the extension icon)
3. **Refresh** your browser at `http://localhost:3000`
4. **Test** - plans should now load from Google Sheets ✅

---

## 🧪 Alternative: MOCK_MODE (No Extension Needed)

If you can't install an extension right now:

1. Open `script.js`
2. Find line ~16:
   ```javascript
   MOCK_MODE: false,  // ← Change to true
   ```
3. Save and refresh browser
4. Uses sample data - perfect for testing UI!

---

## ✅ Checklist

- [ ] Installed CORS extension
- [ ] Enabled extension in browser
- [ ] Refreshed browser at `http://localhost:3000`
- [ ] Checked console (F12) - should show plans loading
- [ ] Test registration form submission

---

## 🎉 That's It!

Your site is now fully functional with the real backend!
