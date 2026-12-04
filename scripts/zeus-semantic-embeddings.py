"""Representaciones locales de Knowledge. Ejecutar sin llama.cpp residente."""
import argparse
import csv
import json
from pathlib import Path
import sys
from time import perf_counter

parser = argparse.ArgumentParser()
parser.add_argument("zeus", type=Path)
parser.add_argument("output", type=Path)
args = parser.parse_args()
sys.path.insert(0, str(args.zeus.resolve() / "scripts"))
from zeus_knowledge import Encoder
from inference import require_ram, ResourceError
import psutil

root = Path(__file__).resolve().parents[1]
with (root / "src/orientador/data/manantial-carreras.csv").open(encoding="utf-8-sig") as file:
    careers = list(csv.DictReader(file))
cases = json.loads((root / "scripts/zeus-semantic-cases.json").read_text(encoding="utf-8-sig"))
try:
    available = require_ram(1800)
    start = perf_counter()
    encoder = Encoder()
    keys = ("nombre", "tipo", "area", "cursos_relacionados", "intereses_afines", "salidas_laborales")
    vectors = {row["id"]: encoder.vector(" · ".join(row[key] for key in keys)) for row in careers}
    index_ms = round((perf_counter() - start) * 1000, 1)
    queries = {}
    for identifier, interests, _ in cases["desarrollo"] + cases["reserva"]:
        start = perf_counter()
        vector = encoder.vector("Intereses: " + "; ".join(interests))
        scores = {key: sum(a * b for a, b in zip(vector, other, strict=True)) for key, other in vectors.items()}
        queries[identifier] = {"ids": sorted(scores, key=scores.get, reverse=True), "ms": round((perf_counter() - start) * 1000, 1)}
    args.output.write_text(json.dumps({"index_ms": index_ms, "rss": psutil.Process().memory_info().rss / 1048576,
                                      "available": available, "queries": queries, "catalog": vectors}), encoding="utf-8")
    print(f"40 vectores precalculados; {index_ms} ms.")
except ResourceError as error:
    print(str(error))
    sys.exit(4)
