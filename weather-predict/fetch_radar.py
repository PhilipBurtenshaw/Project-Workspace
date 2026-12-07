"""
Pull recent Dublin radar composite files from the Met Éireann Open
Data Portal for short-term rainfall nowcasting near Saggart.

The portal's exact file listing/API structure is documented at:
    https://opendata.met.ie/documentation

This script is deliberately a *template*: the portal's directory
layout and file-naming convention should be confirmed against the
current documentation before relying on this in production, since
open-data portals reorganise their paths over time. Fill in
RADAR_INDEX_URL and the parsing logic once you've checked the current
docs.

Usage:
    python fetch_radar.py
"""

import os
from datetime import datetime, timezone

import requests

from config import MET_EIREANN_OPENDATA_BASE, DATA_DIR

RADAR_DIR = os.path.join(DATA_DIR, "radar")

# Placeholder — confirm the current path structure at
# https://opendata.met.ie/documentation before using this in production.
RADAR_INDEX_URL = f"{MET_EIREANN_OPENDATA_BASE}/documentation"


def list_available_radar_files() -> list[str]:
    """
    Query the portal's index/catalog and return a list of downloadable
    radar file URLs (Dublin composite, hourly accumulation).

    NOTE: implement against the portal's actual API response format —
    this is left as a stub since the exact schema should be verified
    against current docs rather than guessed.
    """
    raise NotImplementedError(
        "Check https://opendata.met.ie/documentation for the current "
        "radar file listing format, then implement this function."
    )


def download_file(url: str, dest_dir: str) -> str:
    os.makedirs(dest_dir, exist_ok=True)
    filename = os.path.basename(url.rstrip("/").split("?")[0]) or "radar_file"
    dest_path = os.path.join(dest_dir, filename)

    with requests.get(url, timeout=60, stream=True) as resp:
        resp.raise_for_status()
        with open(dest_path, "wb") as f:
            for chunk in resp.iter_content(chunk_size=1 << 16):
                f.write(chunk)

    return dest_path


def main():
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    print(f"[{stamp}] Radar fetch is a template — see docstring for setup steps.")
    print(f"Check current API docs at: {MET_EIREANN_OPENDATA_BASE}/documentation")


if __name__ == "__main__":
    main()
