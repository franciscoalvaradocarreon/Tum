#!/usr/bin/env python3
"""Comprueba que una ráfaga de lectura termina en 429 y no tumba Tum."""
import json
import threading
import time
from collections import Counter

import requests

BASE = 'http://127.0.0.1:4000/api'
TOTAL = 650
WORKERS = 10
login = requests.post(BASE + '/auth/login', json={
    'email': 'lucia@estudionorte.mx', 'password': 'tum2026'
}, timeout=15)
if not login.ok:
    raise SystemExit(f'Login falló: {login.status_code}')
headers = {'Authorization': 'Bearer ' + login.json()['token']}
statuses = Counter()
lock = threading.Lock()
stop = threading.Event()
started_at = time.perf_counter()

def worker():
    session = requests.Session()
    session.headers.update(headers)
    while not stop.is_set():
        response = session.get(BASE + '/bootstrap', timeout=15)
        with lock:
            statuses[response.status_code] += 1

threads = [threading.Thread(target=worker, daemon=True) for _ in range(WORKERS)]
for thread in threads:
    thread.start()
deadline = time.perf_counter() + 20
while sum(statuses.values()) < TOTAL and time.perf_counter() < deadline:
    time.sleep(0.05)
stop.set()
for thread in threads:
    thread.join(timeout=10)
elapsed = time.perf_counter() - started_at
print(json.dumps({
    'requests': sum(statuses.values()),
    'seconds': round(elapsed, 2),
    'rps': round(sum(statuses.values()) / elapsed, 2),
    'statuses': dict(statuses),
    'tum_health': requests.get(BASE + '/health', timeout=5).json(),
}, indent=2))
