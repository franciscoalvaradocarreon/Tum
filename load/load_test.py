#!/usr/bin/env python3
"""Prueba de carga ligera y controlada para Tum local/staging."""
import argparse
import json
import statistics
import threading
import time
from collections import Counter

import requests


def percentile(values, fraction):
    if not values:
        return 0
    ordered = sorted(values)
    index = min(len(ordered) - 1, int(len(ordered) * fraction))
    return ordered[index]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--base', default='http://127.0.0.1:4000/api')
    parser.add_argument('--email', default='lucia@estudionorte.mx')
    parser.add_argument('--password', default='tum2026')
    parser.add_argument('--path', default='/bootstrap')
    parser.add_argument('--duration', type=int, default=20)
    parser.add_argument('--concurrency', type=int, default=10)
    args = parser.parse_args()

    login = requests.post(args.base + '/auth/login', json={
        'email': args.email, 'password': args.password
    }, timeout=15)
    if not login.ok:
        raise SystemExit(f'Login falló: HTTP {login.status_code} {login.text}')
    headers = {'Authorization': 'Bearer ' + login.json()['token']}

    latencies = []
    statuses = Counter()
    errors = Counter()
    lock = threading.Lock()
    stop = threading.Event()
    barrier = threading.Barrier(args.concurrency + 1)

    def worker():
        session = requests.Session()
        session.headers.update(headers)
        barrier.wait()
        while not stop.is_set():
            started = time.perf_counter()
            try:
                response = session.get(args.base + args.path, timeout=15)
                elapsed = (time.perf_counter() - started) * 1000
                with lock:
                    latencies.append(elapsed)
                    statuses[response.status_code] += 1
                    if response.status_code == 429:
                        errors['rate_limited'] += 1
                    elif response.status_code >= 500:
                        errors['server_error'] += 1
            except Exception as error:
                with lock:
                    errors[type(error).__name__] += 1

    threads = [threading.Thread(target=worker, daemon=True) for _ in range(args.concurrency)]
    for thread in threads:
        thread.start()
    barrier.wait()
    started = time.perf_counter()
    time.sleep(args.duration)
    stop.set()
    for thread in threads:
        thread.join(timeout=20)
    elapsed = time.perf_counter() - started

    print(json.dumps({
        'endpoint': args.path,
        'duration_seconds': round(elapsed, 2),
        'concurrency': args.concurrency,
        'requests': sum(statuses.values()) + sum(errors.values()),
        'rps': round((sum(statuses.values()) + sum(errors.values())) / elapsed, 2),
        'statuses': dict(statuses),
        'errors': dict(errors),
        'latency_ms': {
            'p50': round(statistics.median(latencies), 1) if latencies else 0,
            'p95': round(percentile(latencies, .95), 1),
            'p99': round(percentile(latencies, .99), 1),
            'max': round(max(latencies), 1) if latencies else 0,
        },
    }, indent=2))


if __name__ == '__main__':
    main()
