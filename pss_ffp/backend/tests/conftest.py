import os
import tempfile
from pathlib import Path

import pytest

# A throwaway database for the whole test run (set before the app is imported).
os.environ["FFP_DATABASE"] = str(Path(tempfile.mkdtemp(prefix="ffp-test-")) / "ffp.db")

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.seed import seed  # noqa: E402

PASSWORD = "admin123"


@pytest.fixture()
def client():
    """Fresh demo data for every test."""
    seed()
    with TestClient(app) as c:
        yield c


def sign_in(client, login: str = "ADM001", password: str = PASSWORD) -> dict:
    r = client.post("/api/v1/auth/login", json={"login": login, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


@pytest.fixture()
def admin(client):
    return sign_in(client)
