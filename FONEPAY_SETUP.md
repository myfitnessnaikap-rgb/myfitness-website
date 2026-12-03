# 📱 Fonepay Dynamic QR Setup Guide

## Overview
This gym website integrates **Fonepay Nepal's Dynamic QR API** to allow members to pay membership fees by scanning a QR code. The flow is:

1. Member registers → Data saved to Google Sheets
2. Backend generates Fonepay dynamic QR with plan amount
3. Frontend displays QR code on thank-you page
4. Member scans & pays using any Fonepay-supported app (Payme, eSewa, etc.)
5. Payment status auto-updates in Google Sheets

---

## 🔑 Required Credentials

You need to obtain these from your Fonepay merchant account:

| Variable | Description | Where to Find |
|----------|-------------|---------------|
| `MERCHANT_CODE` | Your unique merchant identifier | Fonepay dashboard / contract |
| `SECRET_KEY` | HMAC signing key (for SHA512 signature) | Generated in Fonepay merchant portal |
| `USERNAME` | API username for QR requests | Fonepay integration docs |
| `PASSWORD` | API password for QR requests | Fonepay integration docs |

---

## 📝 Configuration Steps

### Step 1: Update Google Apps Script Configuration

Open your Google Apps Script project (`google-apps-script.gs`) and update the CONFIG section:

```javascript
var CONFIG = {
  // ... other config ...
  
  FONEPAY: {
    MERCHANT_CODE: 'YOUR_ACTUAL_MERCHANT_CODE',    // e.g., 'MF00123'
    SECRET_KEY: 'YOUR_ACTUAL_SECRET_KEY',           // HMAC signing key (SHA512)
    USERNAME: 'YOUR_API_USERNAME',                  // API username
    PASSWORD: 'YOUR_API_PASSWORD',                  // API password
    LIVE_API: 'https://merchantapi.fonepay.com/api' // Production URL
  }
};
```

**⚠️ Security Note:** Keep these credentials secure. Do NOT commit them to public repositories.

### Step 2: Deploy Google Apps Script

1. Open your Apps Script project at `https://script.google.com/`
2. Click **Deploy** → **New deployment**
3. Select type: **Web app**
4. Configure:
   - **Description:** Fonepay QR Generation v1
   - **Execute as:** Me (your email)
   - **Who has access:** Anyone
5. Click **Deploy**
6. Copy the Web App URL and update `CONFIG.API_URL` in both:
   - `script.js` (line 7)
   - `thank-you.html` (line 14)

### Step 3: Test QR Generation

Use the local test endpoint to verify setup:

```bash
# Test locally with Node server (using sandbox credentials)
curl -X POST http://localhost:3000 \
  -d "action=generateQr&transactionId=TEST123&amount=50"
```

Expected response (HTML with postMessage):
```html
<!DOCTYPE html>
<html>
<body>
<script>
window.parent.postMessage(JSON.stringify({"success":true,"qrMessage":"..."}),'*');
</script>
</body>
</html>
```

---

## 🔄 Payment Flow

### Complete User Journey

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐     ┌──────────┐
│  Member     │     │  Your Website│     │  Fonepay    │     │ Google   │
│  Registers  │────▶│              │────▶│  API        │────▶│ Sheets   │
│  (Form)     │     │              │     │ (QR Gen)    │     │          │
└─────────────┘     └──────┬───────┘     └─────────────┘     └──────────┘
                            │
                            ▼
                    ┌──────────────┐
                    │ Thank You    │
                    │ Page         │
                    │ (QR Display) │
                    └──────┬───────┘
                           │
                           ▼ Member scans QR & pays
                    ┌──────────────┐
                    │ Payment      │
                    │ Callback     │
                    └──────────────┘
```

### Frontend Flow

1. **Registration Submit** → Calls `registerMember` → Saves to Sheets
2. **QR Generation** → Calls `generateQr` → Returns QR message string
3. **Thank You Page** → Displays QR code image via Google Chart API
4. **Auto-Polling** → Checks `checkPaymentStatus` every 500ms for up to 10 seconds
5. **Payment Success** → Updates UI when `paymentStatus === 'PAID'`

---

## 🧪 Testing with Sandbox

Fonepay provides a sandbox/testing environment:

| Environment | API Base URL |
|-------------|--------------|
| **Sandbox** | `https://sandbox.merchantapi.fonepay.com/api` |
| **Production** | `https://merchantapi.fonepay.com/api` |

Update `CONFIG.FONEPAY.DOMAIN` accordingly.

### Test Credentials (Sandbox)
Use the provided test credentials from Fonepay for sandbox testing:

```
Merchant Code: fonepay123
Secret Key: fonepay
Username: bijayk
Password: password
```

⚠️ Do NOT use these in production. Get your own credentials from Fonepay merchant portal.

---

## 🔒 Security Best Practices

1. **Never expose API keys in frontend code** - All HMAC signing happens server-side (GAS)
2. **Use environment variables** when possible (not available in GAS, so keep config private)
3. **Revoke credentials** immediately if compromised
4. **Monitor logs** regularly for suspicious activity
5. **Use HTTPS** everywhere (GitHub Pages + GAS web app both support this)

---

## 🐛 Troubleshooting

### QR Not Generating
- Check Apps Script execution log for errors
- Verify `MERCHANT_CODE` and `TRANSLATION_KEY` are correct
- Ensure API username/password are valid
- Check Google Drive logs (`MyFitness Website Logs` → `post_requests.log`)

### Payment Not Reflecting
- Wait up to 5 minutes for callback processing
- Check if payment status updated in Sheets
- Verify `handlePaymentCallback` is being called by Fonepay

### CORS Errors (Local Testing)
- Install CORS extension for localhost testing
- Or use the remote test endpoint (`test.html`)

---

## 📚 API Reference

### Generate QR Code
```
POST /exec?action=generateQr
Body: transactionId=..., amount=...
Response: { success, qrMessage, wsUrl }
```

### Check Payment Status
```
GET /exec?action=checkPaymentStatus&transactionId=...
Response: { success, paymentStatus, isPaid }
```

### Payment Callback (Webhook)
```
POST /exec?action=paymentCallback
Body: transaction_uuid=..., status=..., fonepay_transaction_id=...
```

---

## 📞 Support

- **Fonepay Merchant Support:** +977-01-XXXXXXX
- **Email:** merchant.support@fonepay.com.np
- **Documentation:** [Fonepay Developer Portal](https://developer.fonepay.com.np)
