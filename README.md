# 🏋️ MyFitness Gym Website

A modern, dark-themed gym registration website with integrated payment processing (Fonepay) and Google Sheets storage.

## 📁 Project Structure

```
MyFitnessWebsite/
├── index.html          # Main landing page + registration form
├── style.css           # Dark theme styling (responsive)
├── script.js           # Client-side logic & Fonepay integration
├── thank-you.html      # Payment success page
├── error.html          # Payment failure page
├── google-apps-script.gs  # Google Apps Script backend code
└── README.md           # This file
```

## 🚀 Setup Guide (Step-by-Step)

### STEP 1: Set Up Google Sheets & Drive (Backend)

#### 1.1 Create Google Sheet
1. Go to [Google Sheets](https://sheets.google.com)
2. Create a **new spreadsheet** named "MyFitness Database"
3. You'll get a Spreadsheet ID from the URL: `https://docs.google.com/spreadsheets/d/THIS_IS_YOUR_ID/edit`

#### 1.2 Create Two Sheets (Tabs)

**Sheet 1 - Rename to "Members"** with these columns in Row 1:
```
Timestamp | Transaction ID | Full Name | Email | Phone | DOB | Weight(kg) | Height(cm) | Health Issues | Plan ID | Plan Name | Price | Duration | Photo URL | Payment Status | Payment TX ID | Member Since
```

**Sheet 2 - Rename to "Plans"** with these columns in Row 1:
```
Plan ID | Plan Name | Price(NPR) | Duration | Features | Featured | Status
```

Add sample data to Plans sheet (Row 2 onwards):
```
basic | Basic | 500 | month | Gym Access,Basic Equipment | FALSE | ACTIVE
premium | Premium | 1000 | month | Gym Access,All Equipment,Personal Trainer | TRUE | ACTIVE
yearly | Yearly | 8000 | year | Gym Access,All Equipment,Personal Trainer,Freeze Option | FALSE | ACTIVE
```

#### 1.3 Create Google Drive Folder for Photos
1. Go to [Google Drive](https://drive.google.com)
2. Create a new folder named "MyFitness Photos"
3. Copy the **Folder ID** from the URL: `https://drive.google.com/drive/folders/THIS_IS_YOUR_ID`

### STEP 2: Set Up Google Apps Script (Backend API)

#### 2.1 Create the Apps Script Project
1. Go to [Google Apps Script](https://script.google.com)
2. Click **"New Project"**
3. You'll see a code editor - **delete all existing code**
4. Copy the entire contents of `google-apps-script.gs` and paste it in

#### 2.2 Update Configuration
In the script, find and update these values:

```javascript
const CONFIG = {
  PHOTO_FOLDER_ID: 'YOUR_GOOGLE_DRIVE_FOLDER_ID_HERE',  // Paste your Drive folder ID
  FONEPAY: {
    MERCHANT_CODE: 'YOUR_MERCHANT_CODE',                // From your Fonepay account
    TRANSLATION_KEY: 'YOUR_TRANSLATION_KEY',            // From your Fonepay account
    SALT: 'YOUR_SALT_VALUE',                            // From your Fonepay account
    DOMAIN: 'https://payment.fonepay.com.np'
  },
  MEMBERS_SHEET: 'Members',
  PLANS_SHEET: 'Plans'
};
```

#### 2.3 Deploy as Web App
1. Click the **clock icon** (Triggers) on the left sidebar
2. Click **"+ Add Trigger"** (bottom right)
3. Configure:
   - Function: `doGet` → Save
   - Function: `doPost` → Save
4. Click **"Deploy" > "New Deployment"** (gear icon)
5. Select type: **Web App**
6. Configure:
   - Description: "MyFitness API v1"
   - Execute as: **Me** (your email)
   - Who has access: **Anyone** (this allows the frontend to call it without auth)
7. Click **"Deploy"**
8. **Copy the Web App URL** — it looks like:
   `https://script.google.com/macros/s/XXXXXXX/exec`

### STEP 3: Configure Frontend

#### 3.1 Update script.js Configuration
Open `script.js` and update the CONFIG at the top:

```javascript
const CONFIG = {
  // Paste your Google Apps Script Web App URL here
  API_URL: 'https://script.google.com/macros/s/XXXXXXX/exec',

  FONEPAY: {
    MERCHANT_CODE: 'YOUR_MERCHANT_CODE',
    TRANSLATION_KEY: 'YOUR_TRANSLATION_KEY'
  }
};
```

### STEP 4: Deploy to GitHub Pages (Free Hosting)

#### 4.1 Create GitHub Repository
1. Go to [GitHub](https://github.com) and create a **new repository**
2. Name it something like `myfitness-gym`
3. Make it **Public** (required for free GitHub Pages)
4. Click **"Create repository"**

#### 4.2 Upload Files
**Option A - Using GitHub Web Interface:**
1. Click "Add file" > "Upload files"
2. Upload all 5 files: `index.html`, `style.css`, `script.js`, `thank-you.html`, `error.html`
3. Click **"Commit changes"**

**Option B - Using Command Line (if you have Git installed):**
```bash
cd D:/Converge/MyFitnessWebsite
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

#### 4.3 Enable GitHub Pages
1. Go to your repository **Settings** tab
2. Click **"Pages"** in the left sidebar
3. Under "Source", select:
   - Branch: **main** (or master)
   - Folder: **/(root)**
4. Click **"Save"**
5. Wait ~1-2 minutes, then visit your site at:
   `https://YOUR_USERNAME.github.io/YOUR_REPO/`

### STEP 5: Connect Your Custom Domain

Since you've already purchased a domain:

1. In GitHub repo **Settings > Pages**
2. Under "Custom Domain", enter your domain (e.g., `www.myfitness.com`)
3. Click **"Save"**
4. In your domain registrar's DNS settings, add these records:
   ```
   Type: CNAME
   Name: www
   Value: YOUR_USERNAME.github.io
   
   Type: A
   Name: @ (or leave blank)
   Value: 185.199.108.153
   Value: 185.199.109.153
   Value: 185.199.110.153
   Value: 185.199.111.153
   ```

## 🔒 Security Notes

⚠️ **Important:** Since this uses client-side JavaScript, the Fonepay keys are visible in `script.js`. This is acceptable for now since:
- The actual payment processing happens on Fonepay's servers (not our backend)
- We're using their hosted payment page
- Google Apps Script handles sensitive operations server-side

For production-level security, you'd need a proper backend server. For a free solution with Google Apps Script, this is the best approach.

## 📋 Features

- ✅ Dark theme responsive design
- ✅ Dynamic plan loading from Google Sheets
- ✅ Profile photo upload to Google Drive
- ✅ Member data stored in Google Sheets (confidential)
- ✅ Fonepay Nepal payment integration
- ✅ Mobile-friendly layout
- ✅ Custom domain support
- ✅ 100% Free hosting

## 🎨 Customization

### Change Colors
Edit `style.css` variables at the top:
```css
:root {
  --bg-primary: #0a0a0f;      /* Main background */
  --accent: #e94560;          /* Primary accent color */
  --text-primary: #ffffff;    /* Text color */
}
```

### Add New Plans
Just add rows to the "Plans" sheet in Google Sheets - no code changes needed!

### Add Logo
Replace the text logo in `index.html`:
```html
<a href="#" class="logo">
  <img src="logo.png" alt="MyFitness" height="40" />
</a>
```

## 📞 Support

For any issues:
1. Check the browser console (F12) for errors
2. Verify your Google Apps Script deployment is working
3. Check that Google Sheets and Drive folders are correctly configured

## 📊 How Data Flows

```
User fills form → Frontend (script.js)
       ↓
Sends data to Google Apps Script (doPost)
       ↓
├── Saves photo to Google Drive
├── Stores member data in Google Sheets
└── Returns transaction ID
       ↓
Frontend redirects to Fonepay payment page
       ↓
User completes payment
       ↓
Fonepay callback → Google Apps Script updates payment status
```

---

Made with ❤️ for MyFitness Gym
