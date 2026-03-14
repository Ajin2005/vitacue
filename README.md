
# VitaCue - Smart Prescription & Medicine Management App

VitaCue is a full-stack web application designed to help users manage their prescriptions, schedule medicines, track adherence, and monitor potential drug interactions. 

## Features
- **Prescription Scanning**: Extract medicine details from prescription images using OCR (Tesseract.js) or enter them manually.
- **Smart Scheduling & Reminders**: Auto-generates a schedule for Morning, Afternoon, Evening, and Night doses.
- **Adherence Tracking**: Tracks missed and taken doses to calculate a health adherence score.
- **Drug Interactions & Allergy Checking**: Automatically warns users of potential drug-drug interactions or allergies.
- **Family Monitoring**: Caregiver system for families to track loved ones' schedules.
- **Multi-language Support**: English, Hindi, and Malayalam translations.

---

## 🚀 How to Run Locally

### Prerequisites
- [Node.js](https://nodejs.org/) (v16+)
- [MongoDB Community Server](https://www.mongodb.com/try/download/community) running locally on port `27017`

### 1. Backend Setup (Express.js)

1. Open a terminal and navigate to the backend directory:
   ```bash
   cd server
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file in the `server` directory (if not already present):
   ```env
   PORT=5000
   MONGODB_URI=mongodb://localhost:27017/vitacue
   JWT_SECRET=your_super_secret_jwt_key
   ```
4. Start the backend server:
   ```bash
   npm start
   ```
   *(The server will start on `http://localhost:5000`)*

### 2. Frontend Setup (React + Vite)

1. Open a new terminal and navigate to the frontend directory:
   ```bash
   cd client
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   *(The app will open in your browser at `http://localhost:5173`)*

---

## 🌍 How to Deploy

To deploy this application to the internet, you will need to host the Frontend, the Backend, and the Database.

### 1. Database (MongoDB Atlas)
Instead of a local MongoDB, you need a cloud database.
1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) and create a free account.
2. Create a new Cluster and get your **Connection String URI**.
3. Replace `MONGODB_URI` in your backend's `.env` (and in your hosting provider's dashboard) with this Atlas URI.

### 2. Backend Deployment (e.g., Render or Heroku)
**Using Render.com (Free Tier Available):**
1. Create an account on [Render](https://render.com/).
2. Create a new **Web Service** and connect your GitHub repository.
3. Set the **Root Directory** to `server`.
4. Set the **Build Command** to `npm install`.
5. Set the **Start Command** to `npm start`.
6. Add your Environment Variables (`MONGODB_URI` and `JWT_SECRET`) in Render's dashboard.
7. Deploy! Your API will now be hosted at `https://your-api-name.onrender.com`.

### 3. Frontend Deployment (e.g., Vercel or Netlify)
**Using Vercel (Recommended):**
1. Update your frontend API base URL. In `client/src/api.js` (or similar), change `http://localhost:5000` to your new live backend URL (e.g., `https://your-api-name.onrender.com`).
2. Create an account on [Vercel](https://vercel.com/).
3. Create a **New Project** and import your GitHub repository.
4. Set the **Framework Preset** to Vite.
5. Set the **Root Directory** to `client`.
6. Vercel will automatically run `npm run build` and deploy your app.

---

## Tech Stack
- **Frontend**: React, Vite, React Router, CSS Modules, Tesseract.js
- **Backend**: Node.js, Express.js, Mongoose, JWT auth, node-cron
- **Database**: MongoDB
=======
# vitacue
>>>>>>> bf205d42d37696faae0a8535464473f95c2e4501
