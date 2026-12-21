import json
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.database.seed import init_db
from app.database.session import SessionLocal
from app.experiments.tracker import record_experiment_run
from app.intelligence.atmospheric.engine import train_atmospheric_lstm, train_atmospheric_xgboost
from app.intelligence.planetary.engine import (
    train_planetary_cnn,
    train_planetary_resnet18,
    train_planetary_xgboost,
)


def main() -> None:
    db = SessionLocal()
    init_db(db)

    try:
        jobs = [
            ("Atmospheric XGBoost (UCI Air Quality)", lambda: train_atmospheric_xgboost(n_estimators=180, max_depth=5)),
            ("Atmospheric 2-Layer LSTM (UCI Air Quality)", lambda: train_atmospheric_lstm(epochs=12, hidden_size=48)),
            ("Planetary XGBoost Spectral/Texture (EuroSAT RGB)", lambda: train_planetary_xgboost(n_estimators=120, max_train=4000, max_eval=1000)),
            ("Planetary CNN Baseline (EuroSAT RGB)", lambda: train_planetary_cnn(epochs=4, max_train=4000, max_eval=1000)),
            ("Planetary ResNet-18 Transfer (EuroSAT RGB)", lambda: train_planetary_resnet18(epochs=3, max_train=3000, max_eval=1000)),
        ]

        for title, fn in jobs:
            print(f"\n>>> Running: {title}")
            res = fn()
            if res.get("status") != "completed":
                print(f"    Skipped/Blocked: {res}")
                continue

            saved = record_experiment_run(
                db,
                domain=res["domain"],
                name=title,
                model_slug=res["model_slug"],
                dataset_slug=res["dataset_slug"],
                dataset_version=res["dataset_version"],
                architecture=res["architecture"],
                hyperparameters=res["hyperparameters"],
                duration_seconds=res["duration_seconds"],
                metrics=res["metrics"],
                checkpoint_path=res["checkpoint_path"],
                reproducibility=res["reproducibility"],
                artifacts=res.get("artifacts"),
                notes=res.get("notes", ""),
            )
            summary_metrics = {
                k: v for k, v in saved["metrics"].items()
                if k not in {"confusion_matrix", "per_class", "class_names"}
            }
            print(f"    Completed {saved['run_key']} in {saved['duration_seconds']}s")
            print(f"    Metrics: {json.dumps(summary_metrics)}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
