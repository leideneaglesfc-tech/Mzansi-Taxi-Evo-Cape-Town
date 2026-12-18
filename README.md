# 🚐 Mzansi Taxi Evo: Cape Town

**Mzansi Taxi Evo: Cape Town** is a 3D South African minibus taxi driving simulator set across the Mother City. Step into the driver's seat, navigate Cape Town's busy corridors, pick up and drop off commuters at major taxi ranks, dodge potholes and SAPS roadblocks, and build your taxi empire.

---

## 🌍 Cape Town Map & Taxi Ranks

Drive across an open 3D Cape Town road network framed by **Table Mountain**, **Devil's Peak**, **Lion's Head**, and **Table Bay**, featuring 7 iconic taxi ranks and corridors:

* **Cape Town CBD (Station Deck Rank)**
* **Bellville Rank**
* **Nyanga**
* **Gugulethu**
* **Mitchells Plain**
* **Delft**
* **Surrounding Suburbs & Boulevards**

---

## ✨ Key Features

* **Authentic SA Taxi Fleet & Upgrades:** Start with a classic **Ses'fikile** and work your way up to the 16-seater **Toyota Quantum GLX 2020** (complete with the signature South African flag side ribbon). Customize paint colors and upgrade your engine, suspension, brakes, and sound system in the **Garage**.
* **Dynamic Passenger & Rank System:** Pull into covered taxi bays, slide open the door for waving commuters, hoot to attract passengers, and earn fares (`R`) on each trip.
* **Living Cape Town Traffic & Hazards:** Share the road with civilian sedans, bakkies, Fortuner/Everest SUVs, rival taxis, ambulances, and private security patrols—while watching out for **potholes**, **peak-hour congestion**, **road rage**, and **SAPS / Metro Police roadblocks** (pay the fine, try your luck with a "cold drink", or make a run for it).
* **Weather, Time of Day & Fuel:** Toggle between **Day** and **Cape Town Sunset Dusk**, experience dynamic **Sunny**, **Winter Rain**, and **Cape Storm** weather with working windshield wipers, and refuel at local petrol stations (`R24.50/L`).
* **Local Radio & Audio:** Tune into South African radio stations (including *Umhlobo Wenene FM*), hear voice lines from passengers, gaardjies, and traffic officers, and use your signature taxi hooter.
* **Multiple Camera Views & Controls:** Switch between **Chase Cam**, **Cockpit Dash**, **Bonnet Cam**, **Gaardjie Door**, and **Rank Aerial**, with **Automatic or Manual** transmission and both **Steering Wheel** and **Touch/Keyboard** controls.
* **Multiplayer & 3D World Builder:** Join online rooms to cruise Cape Town with other drivers via WebSockets and spawn custom `.glb` 3D objects in the world.
* **Mobile & PC Optimized:** Built with automatic low-end Android detection (and a manual **Gfx** quality toggle) plus Progressive Web App (**PWA**) support for direct installation on Android and Windows/Mac.

---

## 🎮 Controls

| Action | Keyboard | Touch / HUD |
| :--- | :--- | :--- |
| **Steer** | `A` / `D` or `←` / `→` | On-screen Steering Wheel or Arrow Buttons |
| **Accelerate / Brake** | `W` / `S` or `↑` / `↓` | `GAS` / `BRAKE` Pedals |
| **Handbrake** | `Space` | `P` Button |
| **Shift Gears (Manual)** | `Q` (Down) / `E` (Up) | `-` / `+` Shifter |
| **Auto / Manual Toggle** | `T` | `AUTO` / `MANUAL` Button |
| **Switch Camera** | `C` | Camera Button |
| **Headlights** | `L` | Lightbulb Icon |
| **Windshield Wipers** | `V` | Droplet Icon |
| **Cycle Weather** | `B` | Top Weather Button |
| **Engine Ignition** | `I` | Tachometer Ignition Button |
| **Sport Mode** | `M` | Tachometer Sport Toggle |
| **Zen Mode (Hide HUD)** | `Z` | `Hide Controls (Z)` Tab |

---

## 🛠️ Tech Stack

* **Frontend:** React, TypeScript, Tailwind CSS, Lucide Icons
* **3D Engine:** Three.js (`WebGL`, `GLTFLoader`, procedural textures & instanced meshes)
* **Audio:** Custom Web Audio API synthesizer & radio engine
* **Multiplayer:** WebSockets (`/ws`)
* **Packaging:** Vite, PWA (Service Worker), Capacitor (Android `.apk`), Electron Builder (Windows `.exe`)

---

## 🚀 Running & Building Locally

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Start the development server:**
   ```bash
   npm run dev
   ```
3. **Build for production:**
   ```bash
   npm run build
   ```
4. **Build Android APK (Capacitor):**
   ```bash
   npm run build
   npx cap add android && npx cap sync android
   cd android && ./gradlew assembleDebug
   ```
