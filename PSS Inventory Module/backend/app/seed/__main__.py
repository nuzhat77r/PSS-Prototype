import argparse

from app.seed import __doc__ as DOC
from app.seed import seed


def main() -> None:
    p = argparse.ArgumentParser(prog="python -m app.seed", description=DOC, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--past", type=int, default=30, help="days of flight history (default 30)")
    p.add_argument("--future", type=int, default=45, help="days of flights ahead (default 45)")
    p.add_argument("--master-only", action="store_true", help="only master data (no flights, bookings or DCS events)")
    args = p.parse_args()
    counts = seed(args.past, args.future, master_only=args.master_only)
    print("Seeded:", ", ".join(f"{k} {v:,}" for k, v in counts.items()))


if __name__ == "__main__":
    main()
