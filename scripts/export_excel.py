
from openpyxl import load_workbook
from datetime import datetime, date
import csv
import re
from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parent.parent
EXCEL_FILE = PROJECT_DIR / "Sponsor Dataset.xlsx"
OUTPUT_DIR = PROJECT_DIR / "data" / "imports"

SHEETS = {
    "Event": "events",
    "Targets": "targets",
    "Brands": "brands",
    "Sponsor contacts": "sponsor_contacts",
    "Sponsor campaigns": "sponsor_campaigns",
    "Sponsor interactions": "sponsor_interactions",
    "Brand qualification": "brand_qualification",
    "Partner opportunities": "partner_opportunities",
    "Opportunity history": "opportunity_history",
    "Sponsor activations": "sponsor_activations",
}

def clean_column_name(value):
    name = str(value).strip().lower()
    name = re.sub(r"[^a-z0-9]+", "_", name)
    return name.strip("_")


def clean_value(value):
    if isinstance(value, (datetime, date)):
        return value.isoformat()

    if value is None:
        return ""

    # Convert whole-number decimals like 40.0 to 40
    if isinstance(value, float) and value.is_integer():
        return int(value)

    return value


def main():
    if not EXCEL_FILE.exists():
        raise FileNotFoundError(
            f"Excel file not found: {EXCEL_FILE}"
        )

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    workbook = load_workbook(EXCEL_FILE, data_only=True)

    for sheet_name, table_name in SHEETS.items():
        sheet = workbook[sheet_name]
        rows = list(sheet.iter_rows(values_only=True))

        headers = [
            clean_column_name(value)
            for value in rows[0]
        ]

        output_file = OUTPUT_DIR / f"{table_name}.csv"

        with output_file.open(
            "w",
            newline="",
            encoding="utf-8-sig"
        ) as file:
            writer = csv.writer(file)
            writer.writerow(headers)

            for row in rows[1:]:
                if all(value is None for value in row):
                    continue

                writer.writerow([
                    clean_value(value)
                    for value in row
                ])

        record_count = sum(
            1 for row in rows[1:]
            if any(value is not None for value in row)
        )

        print(
            f"Exported {table_name}: "
            f"{record_count} records"
        )

    print("\nAll CSV files created successfully.")
    print(f"Location: {OUTPUT_DIR}")

if __name__ == "__main__":
    main()
