# Raviya AgeClock v2 — Multi-Birthday Platform

**Your Life. Every Second.**  
Powered by **Crypto Raviya** • Designed & Developed by **Raviya Official Developer**  
Domain: `age.cryptoraviya.com`

---

## Key Features

- **Unlimited Multi-Birthday System (`My Countdowns`)**: Save unlimited birthdays under one private account (Father, Mother, Siblings, Friends, My Birthday) with search, sort, View, Edit, and Delete confirmation.
- **Preserved Individual Live Dashboard**: Gold + Obsidian glass hero card with custom background photo, personal logo, relationship badge, live `DAYS | YEARS` toggle, and 6 live Life Statistics cards (`Months`, `Weeks`, `Days`, `Hours`, `Minutes`, `Seconds` since birth).
- **Interactive Photo & Logo Editor (`Cropper.js`)**: Automatically opens when choosing a Logo or Background photo — supports **Crop, Resize, Move, Zoom In/Out, Rotate L/R, Reset, and Live Preview**. Square transparency-preserving logo crop (`512×512 PNG/WebP`) and landscape (`16:9 / 4:3 / Free`) background crop. Nothing uploads until **Save Changes** is confirmed.
- **Browser-Only Live Demo (`demo.html`)**: Try the full AgeClock experience without registering. Saves metadata in `localStorage` and cropped images in `IndexedDB` (never touches MongoDB or Cloudinary). Includes **Clear Demo Data** and **Demo → Registered Account Import**.
- **Bilingual Welcome Email (`Nodemailer` + Gmail SMTP)**: Sends a responsive dark/gold HTML email containing both **English** and **සිංහල** sections on registration, plus separate Verification and Password Reset templates.
- **Secure Backend**: Node.js + Express + MongoDB Atlas (Mongoose), bcrypt password hashing, JWT in HTTP-only cookies, Helmet CSP, CORS, rate limiting, Sharp image optimization, and Cloudinary user-isolated folders.

---

## Project Structure

```text
Raviya AgeClock/
├── server.js               # Express entry point (API + static frontend)
├── package.json
├── .env                    # Local secrets (gitignored — NEVER commit!)
├── .env.example            # Template for environment variables
├── .gitignore
├── config/                 # env.js, db.js, cloudinary.js
├── models/                 # User.js, Birthday.js
├── controllers/            # authController.js, birthdayController.js, profileController.js
├── routes/                 # authRoutes.js, birthdayRoutes.js, profileRoutes.js
├── middleware/             # auth.js, upload.js, rateLimit.js, errorHandler.js
├── services/               # emailService.js, imageService.js
├── templates/              # welcomeEmail.js (EN+SI), verifyEmail.js, resetPasswordEmail.js
├── utils/                  # tokens.js, validators.js
├── tests/                  # age-engine.test.js
├── index.html              # Home / Welcome + Try Live Demo
├── demo.html               # No-login Demo builder
├── login.html              # Sign in + Forgot/Reset password
├── register.html           # Create account + Demo import support
├── dashboard.html          # Individual live age counter dashboard
├── countdowns.html         # My Countdowns (unlimited birthdays)
├── birthday-form.html      # Add / Edit Birthday + Cropper.js Editor
├── profile.html            # Account name, password, delete account
├── css/                    # main.css, auth.css, setup.css, dashboard.css, countdowns.css, editor.css, responsive.css
├── js/                     # api.js, age-engine.js, demo-store.js, image-editor.js, auth.js, dashboard.js, countdowns.js, birthday-form.js, demo.js, profile.js
└── assets/                 # logo/, images/
```

---

## Local Setup

1. Install dependencies (already installed in this workspace):
   ```powershell
   npm install
   ```
2. Open [`.env`](.env) and fill in your real credentials:
   - **`MONGODB_URI`**: Your MongoDB Atlas connection string (`mongodb+srv://...`).
   - **`JWT_SECRET`**: Already auto-generated with a 96-character random secret for local dev (generate a fresh one for production).
   - **`EMAIL_USER`** & **`EMAIL_PASS`**: Your Gmail address + a **Google App Password** (NOT your regular Gmail password).
   - **`CLOUDINARY_CLOUD_NAME`**, **`CLOUDINARY_API_KEY`**, **`CLOUDINARY_API_SECRET`**: From your Cloudinary Dashboard.
3. Start the server:
   ```powershell
   npm start
   ```
   Open `http://localhost:5000`.
   - Even before MongoDB/Email/Cloudinary credentials are added, the server starts cleanly and **Try Live Demo** works 100% locally in your browser!
   - Health status check (no secrets exposed): `http://localhost:5000/api/health`

---

## API Endpoints

- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/auth/verify-email`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`
- **Birthdays**: `GET /api/birthdays`, `POST /api/birthdays`, `GET /api/birthdays/:id`, `PUT /api/birthdays/:id`, `DELETE /api/birthdays/:id`
- **Images**: `POST /api/birthdays/:id/logo`, `DELETE /api/birthdays/:id/logo`, `POST /api/birthdays/:id/background`, `DELETE /api/birthdays/:id/background`
- **Profile**: `GET /api/profile`, `PUT /api/profile`, `PUT /api/profile/password`, `DELETE /api/profile`
- **Health**: `GET /api/health`

---

## Deployment (Render + MongoDB Atlas + Cloudinary)

1. Push the repository to GitHub (verify `.env` and `node_modules/` are NOT tracked — handled by `.gitignore`).
2. Create a **MongoDB Atlas** cluster, create a database user, and allow your host's outbound IPs (or `0.0.0.0/0` with strong credentials).
3. Create a **Cloudinary** account and copy your Cloud Name, API Key, and API Secret.
4. Create a **Web Service** on **Render**:
   - Build command: `npm install`
   - Start command: `npm start`
   - Environment variables: copy all keys from `.env.example`, set `NODE_ENV=production`, `APP_URL=https://age.cryptoraviya.com`, and a new long random `JWT_SECRET`.
5. Attach custom domain `age.cryptoraviya.com` in Render → Settings → Custom Domains, configure DNS records, and verify HTTPS + secure cookies.

---

© 2026 Crypto Raviya • Powered by Crypto Raviya • Designed & Developed by Raviya Official Developer
