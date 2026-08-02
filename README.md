# 🚑 RapidCare

> AI-Powered Emergency Healthcare Response Platform

RapidCare is an intelligent emergency healthcare platform designed to reduce emergency response time by connecting patients, hospitals, and ambulances through real-time location tracking, AI-assisted triage, and digital pre-admission workflows.

The platform enables users to instantly request emergency assistance, locate nearby hospitals, simulate ambulance dispatch, manage patient records, and streamline hospital admission before the patient arrives.

---

## ✨ Features

### 🚨 Emergency Response
- One-click emergency activation
- Real-time emergency workflow
- AI-assisted emergency prioritization
- Instant hospital recommendations

### 🏥 Smart Hospital Discovery
- Interactive map with nearby hospitals
- Live hospital availability
- Capacity and status monitoring
- Hospital information cards

### 🚑 Ambulance Management
- Ambulance simulation
- Real-time ambulance tracking
- Intelligent ambulance assignment
- Dispatch workflow management

### 🧠 AI Medical Intelligence
- AI-powered triage
- Emergency severity prediction
- Machine Learning inference
- Fast patient risk assessment

### 📋 Patient Records
- Digital patient records
- Medical history management
- Pre-admission registration
- Secure record storage

### 🔐 Authentication
- User authentication
- Admin authentication
- Hospital administrator portal
- Secure Supabase integration

### 📊 Admin Dashboard
- Hospital management
- Emergency monitoring
- Ambulance control
- Operational insights

---

# 🏗️ System Architecture

```
                Patient
                   │
                   ▼
         React + Vite Frontend
                   │
         REST API (FastAPI)
                   │
      ┌────────────┼────────────┐
      │            │            │
      ▼            ▼            ▼
 Emergency      ML Service   Patient Records
  Service                     Service

      │            │            │
      └────────────┼────────────┘
                   ▼
              Supabase Database
```

---

# 🛠 Tech Stack

## Frontend

- React
- Vite
- Tailwind CSS
- React Leaflet
- Leaflet

## Backend

- FastAPI
- Python
- REST APIs

## Database

- Supabase

## Machine Learning

- Joblib
- Custom ML Model
- AI-based Emergency Intelligence

---

# 📂 Project Structure

```
RapidCare
│
├── backend
│   ├── routes
│   ├── services
│   ├── utils
│   ├── ml_artifacts
│   └── main.py
│
├── frontend
│   ├── src
│   │   ├── components
│   │   ├── hooks
│   │   ├── api
│   │   ├── utils
│   │   └── data
│   │
│   └── public
│
├── supabase
│   └── migrations
│
├── requirements.txt
└── package.json
```

---

# ⚙️ Installation

## Clone Repository

```bash
git clone https://github.com/yourusername/RapidCare.git

cd RapidCare
```

---

## Backend Setup

Create a virtual environment.

```bash
python -m venv venv
```

Activate it.

### Windows

```bash
venv\Scripts\activate
```

### Linux / macOS

```bash
source venv/bin/activate
```

Install dependencies.

```bash
pip install -r requirements.txt
```

Run the backend.

```bash
uvicorn backend.main:app --reload
```

Backend runs at

```
http://localhost:8001
```

---

## Frontend Setup

Navigate to frontend.

```bash
cd frontend
```

Install packages.

```bash
npm install
```

Run development server.

```bash
npm run dev
```

Frontend runs at

```
http://localhost:5173
```

---

# 🔗 API Endpoints

| Method | Endpoint | Description |
|---------|----------|-------------|
| GET | `/health` | Health Check |
| POST | `/api/emergency` | Trigger Emergency |
| GET | `/api/ambulances` | Ambulance Status |
| POST | `/api/ml` | AI Prediction |
| GET | `/api/records` | Patient Records |

---

# 🧠 AI Components

RapidCare integrates Machine Learning to improve emergency response by:

- Patient severity prediction
- Intelligent triage
- Emergency prioritization
- Decision support
- Fast risk assessment

---

# 📸 Screenshots

Add screenshots here.

```
assets/
├── dashboard.png
├── map.png
├── emergency.png
├── ambulance.png
```

---

# 🚀 Future Improvements

- Live GPS ambulance tracking
- Push notifications
- Wearable device integration
- Voice emergency activation
- Video consultation
- Multi-language support
- Predictive emergency analytics
- IoT health monitoring

---

# 🤝 Contributors

- Nishank
- Subodh
- Mayuresh
