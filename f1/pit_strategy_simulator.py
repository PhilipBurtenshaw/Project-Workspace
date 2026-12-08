"""
F1 Pit Stop Strategy Simulator

Simulates a race with compound selection (soft / medium / hard).
Each compound has a different wear rate and pace advantage.
The simulator decides to pit when predicted lap time loss from tyre
degradation exceeds the time cost of stopping.
"""

import random

# ── Race setup ────────────────────────────────────────────────────────────────
TOTAL_LAPS = 50
PIT_LOSS_SECONDS = 22.0          # time lost in the pit lane per stop

# ── Tyre compound definitions ─────────────────────────────────────────────────
# Each compound: (wear_per_lap_range, base_lap_time_seconds, name)
COMPOUNDS = {
    "soft":   {"wear": (2.5, 4.0), "base_time": 88.5,  "label": "S"},
    "medium": {"wear": (1.5, 2.5), "base_time": 89.5,  "label": "M"},
    "hard":   {"wear": (0.8, 1.5), "base_time": 90.5,  "label": "H"},
}

# Degradation penalty: extra seconds per 10 units of wear
SECONDS_PER_10_WEAR = 0.8

NEXT_COMPOUND = {"soft": "medium", "medium": "hard", "hard": "hard"}
MAX_STOPS = 3


def _lap_pace(compound: str, wear: float) -> float:
    """Expected lap time (s) for a compound at a given wear level."""
    return COMPOUNDS[compound]["base_time"] + (wear / 10) * SECONDS_PER_10_WEAR


def _pit_pays_off(compound: str, wear: float, next_compound: str, laps: int) -> bool:
    """Pit if the per-lap gain from fresh tyres, held over the remaining laps,
    outweighs the pit-lane time loss (conservative: the gain only grows)."""
    avg = sum(COMPOUNDS[compound]["wear"]) / 2
    next_avg = sum(COMPOUNDS[next_compound]["wear"]) / 2
    gain = _lap_pace(compound, wear + avg) - _lap_pace(next_compound, next_avg)
    return gain * laps > PIT_LOSS_SECONDS


def simulate(start_compound: str = "soft") -> None:
    print(f"\n{'Lap':<5} {'Compound':<10} {'Tyre Age':<10} {'Wear':<8} {'Lap Time':>9}  Event")
    print("-" * 60)

    compound = start_compound
    tyre_wear = 0.0
    tyre_age = 0
    pit_stops = 0
    total_time = 0.0

    for lap in range(1, TOTAL_LAPS + 1):
        c = COMPOUNDS[compound]

        # Accumulate wear
        tyre_wear += random.uniform(*c["wear"])

        # Lap time rises with wear
        degradation = (tyre_wear / 10) * SECONDS_PER_10_WEAR
        lap_time = c["base_time"] + degradation + random.uniform(-0.1, 0.1)

        event = ""
        # Snapshot the tyre that actually ran this lap, so a pit-lap row shows
        # the old compound's age/wear next to its own lap time.
        row_label, row_age, row_wear = c["label"], tyre_age + 1, tyre_wear

        # Pit decision: compare the projected cost of staying out for the
        # rest of the race against pitting now (pit loss + fresh tyres).
        remaining = TOTAL_LAPS - lap
        should_pit = tyre_wear > 80                    # forced: tyres gone
        if not should_pit and remaining > 3 and pit_stops < MAX_STOPS:
            nxt = NEXT_COMPOUND[compound]
            should_pit = _pit_pays_off(compound, tyre_wear, nxt, remaining)

        if should_pit and lap < TOTAL_LAPS:
            pit_stops += 1
            total_time += lap_time + PIT_LOSS_SECONDS
            # Cycle through compounds: soft → medium → hard → hard
            compound = NEXT_COMPOUND[compound]
            tyre_wear = 0.0
            tyre_age = 0
            event = f"PIT → {COMPOUNDS[compound]['label']}"
        else:
            total_time += lap_time
            tyre_age += 1

        print(f"{lap:<5} {row_label:<10} {row_age:<10} {row_wear:<8.1f} {lap_time:>9.3f}s  {event}")

    print("-" * 60)
    print(f"Total race time : {total_time:.1f}s  ({total_time/60:.2f} min)")
    print(f"Pit stops       : {pit_stops}")


if __name__ == "__main__":
    simulate(start_compound="soft")
