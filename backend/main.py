import json
import subprocess
from pathlib import Path
from typing import Literal
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="GhostMCU Fault Simulator API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

ROOT_DIR = Path(__file__).resolve().parent.parent
SIM_BIN = ROOT_DIR / "cpp_sim" / "ghostmcu"
LOG_PATH = ROOT_DIR / "logs" / "latest_diag.json"
LATEST_STATE: dict = {}


class SimulationRequest(BaseModel):
    scenario: Literal["NORMAL", "SENSOR_FAIL", "COMM_LOSS"] = "NORMAL"
    fault_tick: int = Field(default=3, ge=1, le=6)
    adc_raw: int = Field(default=9999, ge=0, le=65535)


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "binary_exists": SIM_BIN.exists(),
        "binary_path": str(SIM_BIN),
    }


@app.post("/simulate")
def simulate(req: SimulationRequest):
    if not SIM_BIN.exists():
        raise HTTPException(status_code=500, detail=f"Binary not found: {SIM_BIN}")

    cmd = [str(SIM_BIN), req.scenario, str(req.fault_tick), str(req.adc_raw)]
    proc = subprocess.run(
        cmd,
        cwd=str(SIM_BIN.parent),
        capture_output=True,
        text=True,
        timeout=10,
    )

    if proc.returncode != 0:
        raise HTTPException(status_code=400, detail=proc.stderr.strip() or "Simulation failed")

    try:
        data = json.loads(proc.stdout)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=500, detail=f"Invalid JSON output: {proc.stdout}") from exc

    LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    LOG_PATH.write_text(json.dumps(data, indent=2), encoding="utf-8")

    global LATEST_STATE
    LATEST_STATE = data
    return data


@app.get("/state")
def get_state():
    if LATEST_STATE:
        return LATEST_STATE
    if LOG_PATH.exists():
        return json.loads(LOG_PATH.read_text(encoding="utf-8"))
    return {"message": "No simulation run yet"}
