"""RBDs Setup additions: time-limit templates, time-limit history, template label, creator."""

from tests.test_master_data import API, logs
from tests.test_master_data_more import BAND, body_of
from tests.test_setup_rules import rbd


def test_seeded_templates_and_history(master):
    templates = master.get(f"{API}/rbd-templates", params={"pageSize": 100}).json()["items"]
    assert [t["name"] for t in templates][:3] == ["Domestic J, C, D, Z, P, A, Y, B & W", "Domestic Rest PRBDs", "International Common"] and len(templates) == 7
    hist = master.get(f"{API}/rbd-time-limit-history", params={"pageSize": 100}).json()
    assert hist["total"] == 19
    assert {h["channel"] for h in hist["items"]} == {"backOffice", "frontOffice", "extranetAgency", "gds"}
    gds = master.get(f"{API}/rbd-time-limit-history", params={"channel": "gds", "search": "faisal"}).json()
    assert gds["total"] == 6


def test_template_crud_and_rename_follows_rbds(master):
    r = master.post(f"{API}/rbd-templates", json={"name": "Corporate Standard", "channels": {}})
    assert r.status_code == 201
    dup = master.post(f"{API}/rbd-templates", json={"name": "corporate standard"})
    assert (dup.status_code, dup.json()["errors"]) == (409, {"name": "A template with this name already exists."})
    assert master.post(f"{API}/rbd-templates", json={"name": " "}).json()["errors"] == {"name": "Please enter a template name."}
    a = rbd(master, "A")
    assert master.put(f"{API}/rbds/{a['id']}", json=body_of(a) | {"templateName": "Corporate Standard"}).json()["templateName"] == "Corporate Standard"
    t = r.json()
    assert master.put(f"{API}/rbd-templates/{t['id']}", json={"name": "Corp Std"}).status_code == 200
    assert rbd(master, "A")["templateName"] == "Corp Std"
    assert master.delete(f"{API}/rbd-templates/{t['id']}").status_code == 204


def test_saving_bands_writes_history_and_creator(master):
    before = master.get(f"{API}/rbd-time-limit-history", params={"pageSize": 100}).json()["total"]
    k = rbd(master, "K")
    limits = {"enabled": True, "channels": {"backOffice": [BAND(10080, 1440, 60, 60)], "frontOffice": [], "extranetAgency": [], "gds": []}}
    assert master.put(f"{API}/rbds/{k['id']}", json=body_of(k) | {"timeLimits": limits}).status_code == 200
    after = master.get(f"{API}/rbd-time-limit-history", params={"pageSize": 100}).json()
    assert after["total"] == before + 1 and after["items"][0]["rbdCode"] == "K" and after["items"][0]["channel"] == "backOffice"
    assert logs(master, "rbd", k["id"])[0]["details"].startswith("(Man: ")
