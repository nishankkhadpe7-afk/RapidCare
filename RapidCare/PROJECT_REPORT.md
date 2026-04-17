# RapidCare Project Report

## Overview
RapidCare is an emergency medical response application designed to provide quick access to nearby hospitals and emergency services. The application integrates real-time location services, hospital data, and emergency workflows to assist users in critical situations.

## Project Structure

### Backend (Python)
The backend is built with Python and handles server-side logic, API endpoints, and data services.

- **main.py**: Entry point for the backend server application.
- **routes/**
  - **emergency.py**: API routes for handling emergency-related requests.
- **services/**
  - **emergency_service.py**: Core logic for processing emergency situations and responses.
  - **supabase_service.py**: Integration with Supabase database for data storage and retrieval.
- **utils/**
  - **geo.py**: Geographic utilities for location-based services and calculations.
  - **mappings.py**: Data transformation and mapping utilities.

### Frontend (React/Vite)
The frontend is a modern React application built with Vite, featuring a responsive UI with Tailwind CSS.

- **src/App.jsx**: Main application component that orchestrates the UI.
- **src/main.jsx**: Application entry point and React rendering setup.
- **components/**
  - **EmergencyButton.jsx**: Component for triggering emergency responses.
  - **HospitalCard.jsx**: Displays hospital information in card format.
  - **HospitalMarker.jsx**: Map markers for hospital locations.
  - **MapView.jsx**: Interactive map component for visualizing locations.
  - **RightPanel.jsx**: Side panel for additional information and controls.
  - **Sidebar.jsx**: Navigation and menu sidebar.
  - **Topbar.jsx**: Application header with navigation elements.
  - **ui/**: Reusable UI components including animated numbers, badges, and workflow elements.
- **hooks/**
  - **useEmergencyFlow.js**: Custom hook for managing emergency response workflows.
  - **useHospitalFeed.js**: Hook for fetching and managing hospital data feeds.
- **lib/**
  - **runtimeConfig.js**: Runtime configuration management.
  - **supabase.js**: Frontend Supabase client configuration.
- **utils/**
  - **hospitalStatus.js**: Utilities for hospital status management.
  - **sampleData.js**: Sample data for testing and development.
  - **simulatorConfig.js**: Configuration for simulation features.
  - **testEvaluation.js**: Testing and evaluation utilities.
  - **triage.js**: Triage logic and algorithms.
- **data/**
  - **mockHospitals.js**: Mock hospital data for development and testing.

### Configuration Files
- **package.json**: Node.js dependencies and scripts for the frontend.
- **requirements.txt**: Python dependencies for the backend.
- **vite.config.js**: Vite build configuration.
- **tailwind.config.js**: Tailwind CSS configuration.
- **postcss.config.js**: PostCSS configuration.

## Technologies Used
- **Backend**: Python, Supabase (database)
- **Frontend**: React, Vite, Tailwind CSS
- **Mapping**: Likely uses mapping libraries for the MapView component
- **State Management**: React hooks for local state management

## Key Features
- **Emergency Response**: Quick emergency button activation
- **Hospital Locator**: Map-based hospital discovery and visualization
- **Real-time Data**: Integration with Supabase for live hospital and emergency data
- **Triage System**: Automated triage algorithms for emergency prioritization
- **Workflow Management**: Guided emergency response workflows
- **Simulation Mode**: Testing and evaluation tools for emergency scenarios
- **Responsive Design**: Mobile-friendly interface with Tailwind CSS

## Architecture
The application follows a client-server architecture with:
- A Python backend providing RESTful APIs
- A React frontend consuming the APIs
- Supabase as the cloud database solution
- Geographic services for location-based features

This structure enables rapid emergency response by connecting users directly with available medical facilities and providing real-time situational awareness.