"""python -m app.seed: load the demo master data (idempotent: only missing rows are added)."""

from app.seed import seed

if __name__ == "__main__":
    counts = seed()
    print("Seeded:", ", ".join(f"{v} {k}" for k, v in sorted(counts.items())) if counts else "nothing new (already seeded)")
