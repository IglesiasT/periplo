"""
Corre todas las verificaciones del proyecto y resume cuáles pasaron. Sale con error si alguna falló.

Uso (desde cualquier carpeta):
    python verificar.py
"""
import os
import shutil
import signal
import socket
import subprocess
import sys
import time
from contextlib import contextmanager
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
BACKEND = RAIZ / 'backend'
FRONTEND = RAIZ / 'frontend'

# El Python del entorno del proyecto, en Windows o en cualquier otro sistema.
PYTHON = next(
    (str(p) for p in (BACKEND / '.venv/Scripts/python.exe', BACKEND / '.venv/bin/python') if p.exists()),
    sys.executable,
)
NPX = shutil.which('npx') or 'npx'

PASOS = [
    ('Ruff', BACKEND, [PYTHON, '-m', 'ruff', 'check', '.']),
    ('Migraciones al día', BACKEND, [PYTHON, 'manage.py', 'makemigrations', '--check', '--dry-run']),
    ('Tests del backend', BACKEND, [PYTHON, 'manage.py', 'test', 'mapa']),
    ('Contrato con la API', BACKEND, [PYTHON, 'manage.py', 'test', 'mapa.tests.contrato']),
    ('Tests del frontend', FRONTEND, [NPX, 'vitest', 'run']),
    ('Pantallas de error al día', FRONTEND, ['node', 'scripts/pantallas.mjs', '--comprobar']),
    ('TypeScript', FRONTEND, [NPX, 'tsc', '-b']),
    ('Oxlint', FRONTEND, [NPX, 'oxlint', '--deny-warnings', 'src']),
    ('Build', FRONTEND, [NPX, 'vite', 'build']),
]


def correr(nombre: str, carpeta: Path, comando: list[str]) -> bool:
    resultado = subprocess.run(comando, cwd=carpeta, capture_output=True, text=True, encoding='utf-8', errors='replace')
    # Un paso que no pudo probar algo (no hay Chrome) no falla, pero tampoco es un "ok".
    omitidos = [linea for linea in resultado.stdout.splitlines() if linea.startswith('omitido')]
    print(f'{"FALLA" if resultado.returncode != 0 else "ojo  " if omitidos else "ok   "}  {nombre}', flush=True)
    if resultado.returncode != 0:
        print(resultado.stdout + resultado.stderr, flush=True)
    else:
        for linea in omitidos:
            print(f'       {linea}', flush=True)
    return resultado.returncode == 0


def esta_prendido(puerto: int) -> bool:
    # Por localhost, que prueba IPv4 e IPv6: Django escucha en 127.0.0.1 y Vite solo en ::1.
    try:
        with socket.create_connection(('localhost', puerto), timeout=0.5):
            return True
    except OSError:
        return False


def prender(comando: list[str], carpeta: Path) -> subprocess.Popen:
    return subprocess.Popen(comando, cwd=carpeta, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                            start_new_session=sys.platform != 'win32')


def apagar(proceso: subprocess.Popen):
    if sys.platform == 'win32':
        # npx lanza hijos: hay que apagar el árbol entero.
        subprocess.run(['taskkill', '/T', '/F', '/PID', str(proceso.pid)], capture_output=True)
    else:
        # Lo mismo: se prendió en su propio grupo (ver prender), y se apaga el grupo.
        try:
            os.killpg(proceso.pid, signal.SIGTERM)
        except ProcessLookupError:
            pass
    proceso.wait()


@contextmanager
def servidores():
    """Los dos servidores prendidos durante el bloque: usa los que ya estén y apaga solo los que prendió."""
    propios, puertos = [], []
    if not esta_prendido(8000):
        puertos.append(8000)
        propios.append(prender([PYTHON, 'manage.py', 'runserver', '8000', '--noreload'], BACKEND))
    if not esta_prendido(5173):
        puertos.append(5173)
        propios.append(prender([NPX, 'vite', '--strictPort'], FRONTEND))
    try:
        for _ in range(120):
            if esta_prendido(8000) and esta_prendido(5173):
                break
            time.sleep(0.5)
        yield
    finally:
        for proceso in propios:
            apagar(proceso)
        # El que atiende puede ser un hijo que tarda un poco más: si no, la próxima corrida lo encontraría a medio apagar.
        for _ in range(20):
            if not any(esta_prendido(puerto) for puerto in puertos):
                break
            time.sleep(0.5)


def main() -> int:
    # La consola de Windows usa cp1252 y no sabe escribir lo que imprimen vitest o tsc (╭, ✓).
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')
    # Una lista y no un any(): que se corran todas aunque falle la primera.
    resultados = [correr(*paso) for paso in PASOS]
    # Último: es lo que más tarda. Solo mira, no guarda nada en la base.
    with servidores():
        resultados.append(correr('Recorrido en Chrome', FRONTEND, ['node', 'e2e/recorrido.mjs']))
        # Con la app que dejó el paso Build: es la que abre el celular.
        resultados.append(correr('Recorrido en el celular', FRONTEND, ['node', 'e2e/celular.mjs']))
    return 0 if all(resultados) else 1


if __name__ == '__main__':
    sys.exit(main())
