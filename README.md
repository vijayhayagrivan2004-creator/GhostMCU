# GhostMCU — Virtual Microcontroller Fault Simulator

An end-to-end virtual microcontroller and fault-injection simulator built with **C++17**, **Python (FastAPI)**, and **React (Vite)** to model peripheral behavior, test state machines, and verify fail-safe responses without physical hardware[cite: 2].

## Architecture

- `cpp_sim/` — Models virtual peripherals (**GPIO**, **ADC**, **UART**, and tick execution), fault injection (`NORMAL`, `SENSOR_FAIL`, `COMM_LOSS`), deterministic state transitions (`NORMAL` -> `FAULT_SAFE`), fail-safe outputs, and JSON diagnostic output[cite: 1, 2, 3].
- `backend/` — FastAPI service (`/health`, `/simulate`, `/state`) with Pydantic request/response validation, CORS configuration, subprocess bridge to the C++ binary, and `pytest` tests.
- `frontend/` — React dashboard with scenario presets, simulation controls, live MCU/peripheral status cards, and a per-tick diagnostic log table[cite: 2, 3].
- `logs/` — Runtime diagnostic output generated during simulation runs[cite: 2].

## Quick Start

### 1. Build C++ Simulator
```bash
cd ~/GhostMCU/cpp_sim
g++ -std=c++17 -Wall -Wextra main.cpp -o ghostmcu
./ghostmcu SENSOR_FAIL 3 9999
```[cite: 1, 2]

### 2. Run FastAPI Backend
```bash
cd ~/GhostMCU/backend
python3 -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```[cite: 2, 3]

### 3. Run React Dashboard
```bash
cd ~/GhostMCU/frontend
npm install
npm run dev -- --host 0.0.0.0
```[cite: 2, 3]
