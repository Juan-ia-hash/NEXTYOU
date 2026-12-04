"""Comprueba límites de privacidad de ZEUS sin esperar 30 minutos ni inferir."""
from hashlib import sha256
from pathlib import Path
from secrets import token_urlsafe
import sys
from threading import Event, Lock
from types import SimpleNamespace
from unittest.mock import patch

sys.path.insert(0, str(Path(sys.argv[1]).resolve() / "scripts"))
from zeus_api import ChatAPI, MODEL
from zeus_api_memory import SESSION_TTL
from zeus_security import RequestError, identity

api = ChatAPI()
runtime = SimpleNamespace(STATE=Lock(), PHASE9=True, models=lambda: {MODEL: {}}, profile=lambda options, _: options)
same_uuid = "sesion-ficticia"
first, second = token_urlsafe(32), token_urlsafe(32)
keys = tuple(sha256(token.encode()).hexdigest() for token in (first, second))

def owner(token):
    return identity(keys, SimpleNamespace(headers={"Authorization": "Bearer " + token}))

a, b = owner(first), owner(second)
try:
    owner("invalida")
    raise AssertionError("se aceptó una credencial incorrecta")
except RequestError as error:
    assert error.status == 401
session_a, session_b = (a, same_uuid), (b, same_uuid)
fact = {"role": "user", "content": "Marcador legado ficticio"}
api.sessions[session_a] = (100, "general", [fact])
api.sessions[session_b] = (100, "general", [])
with patch("zeus_api_memory.monotonic", return_value=100 + SESSION_TTL - 1):
    api.expire()
    assert api.sessions[session_a][2] == [fact]
with patch("zeus_api_memory.monotonic", return_value=100 + SESSION_TTL):
    api.expire()
    assert not api.sessions
with patch("zeus_api_memory.monotonic", return_value=110):
    api.sessions[session_a] = (100, "general", [fact])
    data = {"session_id": same_uuid, "messages": [{"role": "user", "content": "Hola"}]}
    _, messages, scope, _, _ = api.prepare(data, b, runtime, Event())
    assert scope == session_b and fact not in messages
    assert api.sessions[session_a][2] == [fact]
    delete = Event()
    _, messages, scope, _, _ = api.prepare(data, a, runtime, delete)
    assert scope == session_a and fact in messages
    api.delete_session(session_b)
    assert not delete.is_set() and session_a in api.sessions
    api.delete_session(session_a)
    api.delete_session(session_a)
    assert delete.is_set() and session_a not in api.sessions

print("TTL 1799/1800, clave inválida, aislamiento entre aplicaciones, legado y borrado idempotente comprobados.")
