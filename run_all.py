"""Start the whole PSS: Inventory API + UI, Pricing API + UI and Sales API + UI, with one command.

    python run_all.py            set up whatever is missing, then start everything
    python run_all.py --setup    reinstall Python and Node dependencies first
    python run_all.py --only inventory-api sales-api    start just these
    python run_all.py --lan      Wi-Fi mode: other devices on the same network can open the screens
                                 (they sign in with the shared username/password in lan_access.json)

Ctrl+C stops everything. A service whose port is already in use is left as it is (it's already running).
The Pricing UI (pss_pricing/frontend) is skipped with a notice until that folder has a package.json.
"""

import argparse
import json
import secrets
import os
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
INV_API = ROOT / "PSS Inventory Module" / "backend"
INV_UI = ROOT / "PSS Inventory Module" / "frontend"
SALES_UI = ROOT / "pss_sales"
SALES_API = SALES_UI / "backend"
PRICING_API = ROOT / "pss_pricing" / "backend"
PRICING_UI = ROOT / "pss_pricing" / "frontend"
FFP_UI = ROOT / "pss_ffp"  # FFP (Skystar loyalty) admin portal
FFP_API = FFP_UI / "backend"
IBE_API = ROOT / "pss_ibe" / "backend"  # booking engine API behind the SkyStar website (on the FFP UI port)

WIN = os.name == "nt"
NPM = "npm.cmd" if WIN else "npm"


LAN_ACCESS = ROOT / "lan_access.json"  # Wi-Fi mode's shared sign-in (created on first use)
FIREWALL_RULE = "PSS Wi-Fi access"
UI_PORTS = (5173, 5174, 5175, 5176)
#: Wi-Fi mode: the screens listen on every network interface and send their API calls through their own port
#: (the APIs stay on 127.0.0.1); the environment below turns that and the sign-in on. Empty = this PC only.
LAN_ENV: dict[str, str] = {}
#: Per-service settings. Pricing offers only filed fares: a class without a fare is not sold, instead of an
#: indicative DUMMY_V1 price (Sales keeps its own indicative prices for when Pricing is down).
SERVICE_ENV: dict[str, dict[str, str]] = {"pricing-api": {"PRICING_FALLBACK_ENABLED": "false"}}


def ui_cmd(port: int) -> list:
    return [NPM, "run", "dev", "--", "--port", str(port), "--strictPort", *(["--host", "0.0.0.0"] if LAN_ENV else [])]


def venv_python(folder: Path) -> Path:
    return folder / ".venv" / ("Scripts/python.exe" if WIN else "bin/python")


# name: (folder, port, command, health URL, what to open).
# The APIs are restarted by this launcher when their code changes (see watch_code). uvicorn's own --reload isn't
# used: on Windows it restarts its worker with a Ctrl+C event, which reaches the whole console and stops everything.
SERVICES = {
    "inventory-api": (INV_API, 8080, lambda: [venv_python(INV_API), "-m", "uvicorn", "app.main:app", "--port", "8080"],
                      "http://127.0.0.1:8080/api/v1/health", "http://localhost:8080/api/v1/docs"),
    "pricing-api": (PRICING_API, 8081, lambda: [venv_python(PRICING_API), "-m", "uvicorn", "app.main:app", "--port", "8081"],
                    "http://127.0.0.1:8081/api/v1/health", "http://localhost:8081/api/v1/docs"),
    "sales-api": (SALES_API, 3000, lambda: [venv_python(SALES_API), "-m", "uvicorn", "app.main:app", "--port", "3000"],
                  "http://127.0.0.1:3000/health", "http://localhost:3000/docs"),
    "ffp-api": (FFP_API, 8082, lambda: [venv_python(FFP_API), "-m", "uvicorn", "app.main:app", "--port", "8082"],
                "http://127.0.0.1:8082/api/v1/health", "http://localhost:8082/api/v1/docs"),
    "ibe-api": (IBE_API, 8083, lambda: [venv_python(IBE_API), "-m", "uvicorn", "app.main:app", "--port", "8083"],
                "http://127.0.0.1:8083/ibe/api/v1/health", "http://localhost:8083/ibe/api/v1/docs"),
    "inventory-ui": (INV_UI, 5173, lambda: ui_cmd(5173), "http://localhost:5173", "http://localhost:5173"),
    "sales-ui": (SALES_UI, 5174, lambda: ui_cmd(5174), "http://localhost:5174", "http://localhost:5174"),
    "pricing-ui": (PRICING_UI, 5175, lambda: ui_cmd(5175), "http://127.0.0.1:5175", "http://localhost:5175"),
    "ffp-ui": (FFP_UI, 5176, lambda: ui_cmd(5176), "http://localhost:5176", "http://localhost:5176"),
}
COLORS = {"inventory-api": "\033[36m", "pricing-api": "\033[33m", "sales-api": "\033[35m", "inventory-ui": "\033[34m", "sales-ui": "\033[32m",
          "pricing-ui": "\033[93m", "ffp-api": "\033[91m", "ibe-api": "\033[31m", "ffp-ui": "\033[95m"}


def available(name: str) -> bool:
    """The Pricing UI is being built: start it only once pss_pricing/frontend has a package.json."""
    if name == "pricing-ui" and not (PRICING_UI / "package.json").exists():
        say("pricing-ui: pss_pricing/frontend/package.json doesn't exist yet, so the Pricing UI is skipped")
        return False
    return True
RESET = "\033[0m"


def say(msg: str) -> None:
    print(f"\033[1m[run_all]\033[0m {msg}", flush=True)


def run(cmd: list, cwd: Path) -> None:
    say(f"{cwd.name}: {' '.join(map(str, cmd))}")
    subprocess.run([str(c) for c in cmd], cwd=cwd, check=True)


def port_in_use(port: int) -> bool:
    with socket.socket() as s:
        s.settimeout(0.3)
        return s.connect_ex(("127.0.0.1", port)) == 0


# ── Wi-Fi mode ───────────────────────────────────────────────────────────────
def lan_ip() -> str | None:
    """This PC's address on the network it reaches the internet through (no packet is sent)."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except OSError:
        return None


def lan_credentials(password: str | None) -> tuple[str, str]:
    data = {}
    if LAN_ACCESS.exists():
        try:
            data = json.loads(LAN_ACCESS.read_text(encoding="utf-8"))
        except ValueError:
            data = {}
    if password or not data.get("password"):
        data = {"user": data.get("user") or "pss", "password": password or secrets.token_urlsafe(9),
                "note": "Shared sign-in for the PSS screens from other devices in Wi-Fi mode (run_all.py --lan). "
                        "Change the password with: python run_all.py --lan --lan-password NEW"}
        LAN_ACCESS.write_text(json.dumps(data, indent=2), encoding="utf-8")
    return data["user"], data["password"]


def firewall_allows() -> bool:
    if not WIN:
        return True
    r = subprocess.run(["netsh", "advfirewall", "firewall", "show", "rule", f"name={FIREWALL_RULE}"], capture_output=True, text=True)
    # The rule must cover every screen port (older rules stopped at 5175, before the FFP screen).
    return r.returncode == 0 and f"{UI_PORTS[0]}-{UI_PORTS[-1]}" in r.stdout


def allow_firewall() -> None:
    """Asks Windows (one UAC prompt) to let other devices reach the screen ports."""
    if firewall_allows():
        return
    say(f"Windows Firewall: adding rule '{FIREWALL_RULE}' for TCP {', '.join(map(str, UI_PORTS))}; approve the Windows prompt")
    script = ROOT / "allow-wifi-access.bat"
    subprocess.run(["powershell", "-NoProfile", "-Command", f"Start-Process -FilePath '{script}' -Verb RunAs -Wait"], capture_output=True)
    if firewall_allows():
        say("Windows Firewall rule added")
    else:
        say(f"the firewall rule isn't there: other devices can't connect until you run {script.name} as administrator")


def local_only(port: int, ip: str | None) -> bool:
    """A screen already running on `port` that this PC reaches but the network can't (started without --lan)."""
    if not ip:
        return False
    with socket.socket() as s:
        s.settimeout(0.5)
        return s.connect_ex((ip, port)) != 0


# ── setup ────────────────────────────────────────────────────────────────────
def setup_python(folder: Path, force: bool) -> None:
    py = venv_python(folder)
    if not py.exists():
        run([sys.executable, "-m", "venv", ".venv"], folder)
        force = True
    # Reinstall when requirements.txt changed since the last install.
    stamp = folder / ".venv" / "requirements.installed"
    wanted = (folder / "requirements.txt").read_text(encoding="utf-8")
    if force or not stamp.exists() or stamp.read_text(encoding="utf-8") != wanted:
        run([py, "-m", "pip", "install", "-q", "--disable-pip-version-check", "-r", "requirements.txt"], folder)
        stamp.write_text(wanted, encoding="utf-8")


def setup_node(folder: Path, force: bool) -> None:
    if force or not (folder / "node_modules").exists():
        run([NPM, "install", "--no-fund", "--no-audit"], folder)


def setup(names: list[str], force: bool) -> None:
    if not shutil.which(NPM) and any(n.endswith("-ui") for n in names):
        sys.exit("Node.js (npm) isn't installed or isn't on PATH: https://nodejs.org/")
    if "inventory-api" in names:
        setup_python(INV_API, force)
        if not port_in_use(8080):  # migrate only while the API is stopped
            run([venv_python(INV_API), "-m", "alembic", "upgrade", "head"], INV_API)  # create or upgrade the tables
    if "pricing-api" in names:
        setup_python(PRICING_API, force)
        if not port_in_use(8081):  # migrate only while the API is stopped (creates pricing.db)
            run([venv_python(PRICING_API), "-m", "alembic", "upgrade", "head"], PRICING_API)
    if "sales-api" in names:
        setup_python(SALES_API, force)
    if "ffp-api" in names:
        setup_python(FFP_API, force)  # ffp.db is created and filled with the demo data on its first start
    if "ibe-api" in names:
        setup_python(IBE_API, force)  # ibe.db (web bookings and payments) is created on its first start
    for name, folder in (("inventory-ui", INV_UI), ("sales-ui", SALES_UI), ("pricing-ui", PRICING_UI), ("ffp-ui", FFP_UI)):
        if name in names:
            setup_node(folder, force)


# ── run ──────────────────────────────────────────────────────────────────────
def pipe(name: str, proc: subprocess.Popen) -> None:
    color = COLORS[name] if sys.stdout.isatty() or WIN else ""
    for line in iter(proc.stdout.readline, ""):
        print(f"{color}{name:>13} |{RESET} {line.rstrip()}", flush=True)


def wait_healthy(url: str, seconds: int = 60) -> bool:
    end = time.time() + seconds
    while time.time() < end:
        try:
            with urllib.request.urlopen(url, timeout=5):
                return True
        except Exception:
            time.sleep(1)
    return False


def kill(p: subprocess.Popen) -> None:
    if p.poll() is None:
        if WIN:
            subprocess.run(["taskkill", "/PID", str(p.pid), "/T", "/F"], capture_output=True)
        else:
            os.killpg(p.pid, signal.SIGTERM)
        try:
            p.wait(10)
        except subprocess.TimeoutExpired:
            pass


def stop(procs: dict[str, subprocess.Popen]) -> None:
    for name, p in procs.items():
        if p.poll() is None:
            say(f"stopping {name}")
            kill(p)


def launch(name: str) -> subprocess.Popen:
    folder, _, cmd, _, _ = SERVICES[name]
    proc = subprocess.Popen(
        [str(c) for c in cmd()], cwd=folder, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace",
        env={**os.environ, "PYTHONUNBUFFERED": "1", "FORCE_COLOR": "1", **(LAN_ENV if name.endswith("-ui") else {}), **SERVICE_ENV.get(name, {})}, start_new_session=not WIN,
        # Its own process group, so a Ctrl+C meant for one service never reaches the others.
        creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if WIN else 0,
    )
    threading.Thread(target=pipe, args=(name, proc), daemon=True).start()
    return proc


def code_stamp(folder: Path) -> float:
    """Newest modification time of the API's Python code (its app/ folder)."""
    return max((f.stat().st_mtime for f in (folder / "app").rglob("*.py") if "__pycache__" not in f.parts), default=0)


STAMPS: dict[str, float] = {}  # code_stamp of each API when it was last started


def watch_code(procs: dict[str, subprocess.Popen], restarting: set[str]) -> None:
    """Restart an API when its code changes (after a second of quiet, so a multi-file save restarts it once)."""
    STAMPS.update({n: code_stamp(SERVICES[n][0]) for n in procs if n.endswith("-api")})
    stamps = STAMPS
    while True:
        time.sleep(1.5)
        for name, before in list(stamps.items()):
            now = code_stamp(SERVICES[name][0])
            if now == before or name in restarting:  # unchanged, or crashed and waiting in _revive
                continue
            time.sleep(1)
            stamps[name] = code_stamp(SERVICES[name][0])
            say(f"{name}: code changed, restarting")
            restarting.add(name)
            kill(procs[name])
            procs[name] = launch(name)
            restarting.discard(name)
            if not wait_healthy(SERVICES[name][3]):
                say(f"{name} didn't come back up; see its log above (fix the code and save again)")


def _revive(name: str, procs: dict[str, subprocess.Popen], restarting: set[str]) -> None:
    """After an API crashed, start it again once its code changes."""
    before = code_stamp(SERVICES[name][0])
    while code_stamp(SERVICES[name][0]) == before:
        time.sleep(1.5)
    time.sleep(1)
    STAMPS[name] = code_stamp(SERVICES[name][0])
    say(f"{name}: code changed, starting it again")
    procs[name] = launch(name)
    restarting.discard(name)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--setup", action="store_true", help="reinstall Python and Node dependencies")
    ap.add_argument("--only", nargs="+", choices=list(SERVICES), help="start only these services")
    ap.add_argument("--lan", action="store_true", help="Wi-Fi mode: other devices on the network can open the screens (with a shared sign-in)")
    ap.add_argument("--lan-password", help="set a new shared Wi-Fi password (saved in lan_access.json)")
    args = ap.parse_args()
    names = args.only or list(SERVICES)
    if WIN:
        os.system("")  # turn on ANSI colours in the Windows console
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # Vite prints characters the Windows console codepage lacks

    names = [n for n in names if available(n)]
    setup(names, args.setup)

    ip = None
    if args.lan or args.lan_password:
        user, password = lan_credentials(args.lan_password)
        ip = lan_ip()
        LAN_ENV.update({
            "PSS_LAN_USER": user, "PSS_LAN_PASSWORD": password,
            # API calls go through each screen's own port (its Vite proxy), so other devices never need the API ports.
            "VITE_SALES_API_URL": "/api", "VITE_PRICING_API_URL": "/pricing-api",
            "VITE_API_PROXY_TARGET": "http://127.0.0.1:8080",
        })
        allow_firewall()
        stale = [n for n in names if n.endswith("-ui") and port_in_use(SERVICES[n][1]) and local_only(SERVICES[n][1], ip)]
        if stale:
            sys.exit("These screens are already running for this PC only: " + ", ".join(stale) + ".\n"
                     "Close the other PSS launcher window (or stop them), then run start-lan.bat again.")

    procs: dict[str, subprocess.Popen] = {}
    try:
        # APIs first (Inventory, Pricing, then Sales, which calls both); the UIs call their API.
        for name in names:
            folder, port, cmd, health, _ = SERVICES[name]
            if port_in_use(port):
                say(f"{name}: port {port} is already in use, so it's already running; leaving it")
                continue
            procs[name] = launch(name)
            if name.endswith("-api") and not wait_healthy(health):
                say(f"{name} didn't come up on port {port}; see its log above")

        for name in names:
            if wait_healthy(SERVICES[name][3], 90):
                continue
            say(f"warning: {name} isn't answering at {SERVICES[name][3]}")
        print()
        say("PSS is running:")
        for name in names:
            say(f"  {name:<14} {SERVICES[name][4]}")
        if LAN_ENV:
            print()
            if ip:
                say("Wi-Fi mode: on another device on the same network, open")
                for name, label in (("sales-ui", "Sales"), ("inventory-ui", "Inventory"), ("pricing-ui", "Pricing"), ("ffp-ui", "FFP")):
                    if name in names:
                        say(f"  {label:<10} http://{ip}:{SERVICES[name][1]}")
            else:
                say("Wi-Fi mode: no network address found; connect to the Wi-Fi and start again")
            say(f"  sign in with  user: {LAN_ENV['PSS_LAN_USER']}   password: {LAN_ENV['PSS_LAN_PASSWORD']}   (saved in {LAN_ACCESS.name})")
            say("  this PC must stay on with this window open; the address can change if it reconnects to the Wi-Fi")
        say("Sales logins are in pss_sales/db.json (e.g. admin / admin123). Ctrl+C stops everything.")
        print()
        restarting: set[str] = set()
        threading.Thread(target=watch_code, args=(procs, restarting), daemon=True).start()
        while True:
            for name, p in list(procs.items()):
                if p.poll() is not None and name not in restarting:
                    if name.endswith("-api"):
                        # A crash (e.g. a syntax error just saved): wait for the next code change instead of stopping everything.
                        say(f"{name} exited (code {p.returncode}); it restarts when its code changes again")
                        restarting.add(name)
                        threading.Thread(target=_revive, args=(name, procs, restarting), daemon=True).start()
                        continue
                    say(f"{name} exited (code {p.returncode}); stopping the rest")
                    return
            time.sleep(1)
    except KeyboardInterrupt:
        pass
    finally:
        stop(procs)


if __name__ == "__main__":
    main()
