import json
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.database.seed import init_db
from app.database.session import SessionLocal
from app.experiments.tracker import record_experiment_run
from app.intelligence.atmospheric.reliability import run_causal_horizon_benchmark


def main() -> None:
    db = SessionLocal()
    init_db(db)
    try:
        for h in [1, 3, 6]:
            print(f"\n=== Causal Multi-Horizon Benchmark: t+{h}h ===")
            bench = run_causal_horizon_benchmark(horizon=h, seed=42, lstm_epochs=10)
            for m in bench["models"]:
                artifacts = {
                    "series_sample": bench["series_sample"],
                }
                if "feature_importance" in m:
                    artifacts["feature_importance"] = m["feature_importance"]
                if "loss_curve" in m:
                    artifacts["loss_curve"] = m["loss_curve"]

                saved = record_experiment_run(
                    db,
                    domain="atmospheric",
                    name=f"{m['architecture']} (UCI Air Quality Causal)",
                    model_slug=m["model_slug"],
                    dataset_slug="uci-air-quality",
                    dataset_version="causal_v3",
                    dataset_checksum=bench["dataset_checksum"],
                    data_source="UCI Machine Learning Repository (ID 360)",
                    license_name="CC BY 4.0",
                    architecture=m["architecture"],
                    hyperparameters={"horizon": f"{h}h", "seed": 42},
                    duration_seconds=m["duration_seconds"],
                    metrics=m["metrics"],
                    checkpoint_path=m["checkpoint_path"],
                    reproducibility={"seed": 42, "split_strategy": "chronological_70_15_15_no_shuffle"},
                    eval_sample_hash=bench["eval_sample_hash"],
                    forecast_horizon=f"{h}h",
                    feature_list=bench["features"],
                    normalization_params=bench["normalization_params"],
                    artifacts=artifacts,
                    notes=f"Strictly causal t+{h}h forecast evaluated on common test hash {bench['eval_sample_hash']}. Single-station historical sensor data.",
                    known_limitations="Single-station UCI Air Quality sensor data (Milan, Italy); not global atmospheric coverage.",
                )
                print(f"  {m['architecture']}: {json.dumps(m['metrics'])} | run={saved['run_key']}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
