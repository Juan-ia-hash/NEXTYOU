"""Mide el prompt real de recomendación con el tokenizador local de Qwen."""
import ast
import csv
import json
from pathlib import Path
import sys
import subprocess

from jinja2 import Environment
from tokenizers import Tokenizer

nextyou = Path(__file__).resolve().parents[1]
zeus = Path(sys.argv[1]).resolve()
family = "Qwen3-4B-Instruct-2507"
tokenizer = Tokenizer.from_file(str(zeus / "models/phase10" / family.lower() / "tokenizer.json"))
template = Environment(trim_blocks=True, lstrip_blocks=True).from_string(
    (zeus / "tools/phase9/templates" / (family + ".official.jinja")).read_text(encoding="utf-8"))

def read_setting(file, name):
    tree = ast.parse((zeus / "scripts" / file).read_text(encoding="utf-8-sig"))
    return next(ast.literal_eval(node.value) for node in tree.body
                if isinstance(node, ast.Assign) and any(isinstance(target, ast.Name)
                and target.id == name for target in node.targets))

api = ast.parse((zeus / "scripts/zeus_api.py").read_text(encoding="utf-8-sig"))
instruction = next(node.value for node in ast.walk(api) if isinstance(node, ast.Constant)
                   and isinstance(node.value, str) and node.value.startswith(" Utiliza exclusivamente el catálogo."))
system = read_setting("phase8_engine.py", "CONCISE") + instruction
rows = json.loads((nextyou / "server/zeus-catalog.json").read_text(encoding="utf-8"))["carreras"]
catalog = [dict(id=row["id_nextyou"], nombre=row["nombre"], descripcion=row["descripcion"]) for row in rows]

def measure(name, facts):
    message = subprocess.check_output(
        ["node", "--input-type=module", "-e",
         "import {recommendationPrompt} from './server/zeus-provider.js';"
         "process.stdout.write(recommendationPrompt(JSON.parse(process.argv[1])));",
         json.dumps(facts, ensure_ascii=True)],
        cwd=nextyou, encoding="utf-8")
    user = json.dumps(dict(declaraciones=[message], catalogo=catalog), ensure_ascii=False)
    prompt = template.render(messages=[dict(role="system", content=system),
                                       dict(role="user", content=user)], add_generation_prompt=True)
    count = len(tokenizer.encode(prompt, add_special_tokens=True).ids)
    print(f"{name}: {count} + 384 = {count + 384} / 4096")
    return count + 384 <= 4096

with (nextyou / "src/orientador/data/manantial-perfiles.csv").open(encoding="utf-8-sig", newline="") as file:
    passed = [measure(row["id"], [label + ": " + row[key][:100] for label, key in
              (("Intereses", "intereses"), ("Habilidades", "fortalezas"), ("Preferencias", "preferencia"),
               ("Dificultades", "preocupacion")) if row[key]]) for row in csv.DictReader(file)]
stress = ["Intereses", "Gustos", "Habilidades", "Experiencias", "Valores", "Aspiraciones",
          "Preferencias", "Actividades", "Dificultades", "Estudios"]
passed.append(measure("10 entradas de 100 caracteres con símbolos y emoji",
                      [key + ": " + ("ð🧪é[]🚀_-¿様" * 10) for key in stress]))
sys.exit(0 if all(passed) else 1)
