from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_galaxy10_model_registry_reconciliation():
    res = client.get("/api/v1/models?domain=cosmic")
    assert res.status_code == 200
    models = res.json()
    slugs = {m["slug"]: m for m in models}
    # Scaffold must remain honestly marked untrained
    assert slugs["cosmic-morphology-cnn"]["status"] == "untrained_scaffold"
    # Trained Galaxy10 SDSS checkpoints must be registered separately
    assert slugs["cosmic-vit-sdss"]["status"] == "trained_baseline"
    assert slugs["cosmic-convae-sdss"]["status"] == "trained_unsupervised"


def test_innovation1_cross_domain_evidence_fusion():
    res = client.get("/api/v4/cross-domain/graph")
    assert res.status_code == 200
    body = res.json()
    fusion = body["evidence_fusion"]
    assert fusion["status"] == "completed"
    assert len(fusion["relationships"]) >= 4
    for rel in fusion["relationships"]:
        assert "p_value_permutation" in rel
        assert "adjusted_p_value_bonferroni" in rel
        assert "causation" in rel["causal_disclaimer"].lower()


def test_innovation2_uncertainty_propagation():
    res = client.get("/api/v7/explainability/research")
    assert res.status_code == 200
    up = res.json()["uncertainty_propagation"]
    assert up["status"] == "completed"
    assert up["propagated_interval_coverage"] >= 0.85
    assert "uncertainty_components" in up
    assert len(up["recent_samples"]) >= 5


def test_innovation3_autonomous_hypothesis_testing():
    res = client.post("/api/v9/agent/investigate", json={"query": "Test atmospheric and cosmic hypotheses"})
    assert res.status_code == 200
    body = res.json()
    hyps = body.get("hypothesis_tests", [])
    assert len(hyps) >= 3
    ids = {h["hypothesis_id"] for h in hyps}
    assert {"HYP-ATMO-01", "HYP-ATMO-02", "HYP-COSMIC-01"}.issubset(ids)
