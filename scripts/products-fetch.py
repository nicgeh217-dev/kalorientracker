"""Liest die in Deutschland verkauften Produkte aus dem offiziellen Export von Open Food Facts (ODbL).

Aufruf:  pip install duckdb
         python scripts/products-fetch.py ORDNER/de.jsonl
Danach:  node scripts/build-products.mjs ORDNER/de.jsonl

DuckDB lädt nur die nötigen Spalten (rund 600 MB von 8 GB) und speichert den Export nicht.
"""
import sys
import time
import urllib.request

import duckdb

SOURCE = "https://huggingface.co/datasets/openfoodfacts/product-database/resolve/main/food.parquet"
NUTRIENTS = ("energy-kcal", "energy", "proteins", "carbohydrates", "fat", "fiber", "sugars", "alcohol", "polyols")


def resolve(url):
    """Fragt Hugging Face einmal nach der eigentlichen Adresse. Sonst zählt jeder der vielen Teilabrufe als eigene Anfrage, und nach 3000 in 5 Minuten ist Schluss."""
    with urllib.request.urlopen(urllib.request.Request(url, headers={"Range": "bytes=0-3"})) as res:
        if res.read() != b"PAR1":
            raise SystemExit("Der Export ist keine Parquet-Datei.")
        return res.geturl()


def main(out, limit=None):
    con = duckdb.connect()
    con.execute("install httpfs; load httpfs; set memory_limit='4GB'; set threads=16; set http_retries=8; set http_timeout=60000; set allow_asterisks_in_http_paths=true")
    start = time.time()
    source = resolve(SOURCE)
    rows = f"(select * from read_parquet('{source}') limit {int(limit)})" if limit else f"read_parquet('{source}')"
    con.execute(f"""
        copy (
            select code, brands, lang, unique_scans_n, serving_quantity, product_quantity,
                   list_filter(product_name, lambda x: x.lang in ('main', 'de')) as names,
                   list_filter(popularity_tags, lambda t: t like '%-de-scans-%') as popularity,
                   list_transform(list_filter(nutriments, lambda x: x.name in {NUTRIENTS}),
                                  lambda x: {{'name': x.name, 'g': x."100g"}}) as nutriments
            from {rows}
            where unique_scans_n > 0 and list_contains(countries_tags, 'en:germany') and not coalesce(obsolete, false)
        ) to '{out}' (format json)
    """)
    count = con.execute(f"select count(*) from read_json_auto('{out}', format='newline_delimited')").fetchone()[0]
    print(f"{count} Produkte nach {out} geschrieben ({time.time() - start:.0f} s).")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
