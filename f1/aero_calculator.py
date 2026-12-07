"""
F1 Aerodynamics Calculator

Computes drag force, downforce, and the aerodynamic efficiency ratio (Cl/Cd)
for a given speed. These are the three numbers F1 teams balance per circuit —
high downforce helps cornering but hurts top speed.
"""

import math

# ── Constants ──────────────────────────────────────────────────────────────────
RHO = 1.225          # air density at sea level, kg/m³
FRONTAL_AREA = 1.5   # approximate F1 car frontal area, m²

# ── Circuit presets ────────────────────────────────────────────────────────────
CIRCUITS = {
    "monaco":    {"Cd": 1.05, "Cl": -3.20, "label": "Monaco (high downforce)"},
    "monza":     {"Cd": 0.80, "Cl": -2.20, "label": "Monza (low drag)"},
    "singapore": {"Cd": 1.00, "Cl": -3.00, "label": "Singapore (high downforce)"},
    "spa":       {"Cd": 0.88, "Cl": -2.60, "label": "Spa (balanced)"},
}


def calc(speed_ms: float, Cd: float, Cl: float) -> dict:
    q = 0.5 * RHO * speed_ms ** 2 * FRONTAL_AREA   # dynamic pressure term
    drag      = q * Cd
    downforce = abs(q * Cl)                          # negative Cl = pushes down
    efficiency = abs(Cl) / Cd                        # higher = more grip per drag cost
    return {"drag": drag, "downforce": downforce, "efficiency": efficiency}


def main():
    try:
        speed_kmh = float(input("Speed in km/h: "))
    except ValueError:
        print("Please enter a numeric value.")
        return

    speed_ms = speed_kmh / 3.6

    print(f"\nResults at {speed_kmh:.0f} km/h ({speed_ms:.1f} m/s)\n")
    print(f"{'Circuit':<30} {'Drag (N)':>10} {'Downforce (N)':>15} {'Cl/Cd Ratio':>12}")
    print("-" * 72)

    for circuit, params in CIRCUITS.items():
        r = calc(speed_ms, params["Cd"], params["Cl"])
        print(f"{params['label']:<30} {r['drag']:>10.1f} {r['downforce']:>15.1f} {r['efficiency']:>12.2f}")

    print("\nCl/Cd ratio: higher = more downforce per unit of drag (better cornering efficiency).")


if __name__ == "__main__":
    main()
