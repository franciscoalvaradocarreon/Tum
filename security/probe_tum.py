#!/usr/bin/env python3
"""Pruebas de seguridad no destructivas contra Tum local."""
import base64
import json
import os
import time
import uuid

import requests

BASE = os.getenv('TUM_SECURITY_BASE', 'http://127.0.0.1:4000/api')
ADMIN = (os.getenv('TUM_SECURITY_EMAIL', 'lucia@estudionorte.mx'), os.getenv('TUM_SECURITY_PASSWORD', 'tum2026'))
ANA = (os.getenv('TUM_SECURITY_OTHER_EMAIL', 'ana@estudionorte.mx'), os.getenv('TUM_SECURITY_OTHER_PASSWORD', 'tum2026'))
results = []


def record(name, severity, passed, detail):
    results.append((name, severity, 'PASA' if passed else 'FALLA', detail))


def login(email, password):
    r = requests.post(BASE + '/auth/login', json={'email': email, 'password': password}, timeout=15)
    return r, (r.json().get('token') if r.ok else None)


def auth(token):
    return {'Authorization': 'Bearer ' + token}


def bootstrap(token):
    r = requests.get(BASE + '/bootstrap', headers=auth(token), timeout=15)
    return r, (r.json() if r.ok else {})


admin_res, admin_token = login(*ADMIN)
ana_res, ana_token = login(*ANA)
record('Login de cuentas de prueba', 'info', admin_res.ok and ana_res.ok, f'HTTP {admin_res.status_code}/{ana_res.status_code}')
admin_data = bootstrap(admin_token)[1]
ana_data = bootstrap(ana_token)[1]
project = next(p for p in admin_data['projects'] if p['key'] == 'ATL')
ana = next(m for m in admin_data['members'] if m['email'] == ANA[0]) if 'email' in admin_data['members'][0] else next(m for m in admin_data['members'] if m['name'].startswith('Ana'))

# 1. Endpoints protegidos sin token
r = requests.get(BASE + '/bootstrap', timeout=10)
record('Bootstrap sin token', 'alta', r.status_code == 401, f'HTTP {r.status_code}')

# 2. JWT manipulado: mismo payload, firma inválida.
parts = admin_token.split('.')
payload = json.loads(base64.urlsafe_b64decode(parts[1] + '=='))
payload['sub'] = str(uuid.uuid4())
tampered = parts[0] + '.' + base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip('=') + '.' + parts[2]
r = requests.get(BASE + '/bootstrap', headers=auth(tampered), timeout=10)
record('JWT con firma manipulada', 'alta', r.status_code == 401, f'HTTP {r.status_code}')

# 3. Algoritmo none.
header = base64.urlsafe_b64encode(b'{"alg":"none","typ":"JWT"}').decode().rstrip('=')
none_token = header + '.' + parts[1] + '.'
r = requests.get(BASE + '/bootstrap', headers=auth(none_token), timeout=10)
record('JWT alg=none', 'alta', r.status_code == 401, f'HTTP {r.status_code}')

# 4. CORS con origen no permitido.
r = requests.options(BASE + '/bootstrap', headers={
    'Origin': 'https://evil.example', 'Access-Control-Request-Method': 'GET'
}, timeout=10)
acao = r.headers.get('Access-Control-Allow-Origin')
record('CORS con origen externo', 'alta', acao != 'https://evil.example' and acao != '*', f'HTTP {r.status_code}, ACAO={acao!r}')

# 5. Cabeceras de seguridad del API.
r = requests.get(BASE + '/version', timeout=10)
for header_name in ('content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy'):
    record('Cabecera ' + header_name, 'media', header_name in r.headers, f'{header_name}={r.headers.get(header_name)!r}')

# 6. Enumeración en recuperación de contraseña.
known = requests.post(BASE + '/auth/forgot-password', json={'email': ADMIN[0]}, timeout=10)
unknown = requests.post(BASE + '/auth/forgot-password', json={'email': f'noexiste-{time.time()}@example.com'}, timeout=10)
record('Enumeración de correo en recuperación', 'media',
       known.status_code == unknown.status_code and known.json().get('message') == unknown.json().get('message'),
       f'HTTP {known.status_code}/{unknown.status_code}')

# 7. Proyecto privado y acceso de no miembro.
key = 'SEC' + str(int(time.time()))[-4:]
r = requests.post(BASE + '/projects', headers=auth(admin_token), json={
    'key': key, 'name': 'Proyecto privado de prueba', 'description': 'Security probe',
    'boardType': 'scrum', 'privateProject': True
}, timeout=15)
private_ok = r.status_code == 201
private_id = None
if private_ok:
    data = r.json()['projects']
    private_id = next(p['id'] for p in data if p['key'] == key)
r2 = bootstrap(ana_token)[0]
hidden = private_id is not None and all(p['id'] != private_id for p in r2.json().get('projects', []))
record('Proyecto privado oculto a no miembro', 'alta', private_ok and hidden, f'creado={private_ok}, oculto={hidden}')

# 8. Viewer y commenter.
viewer_comment_status = None
commenter_comment_status = None
commenter_move_status = None
if private_id:
    add = requests.post(BASE + f'/projects/{private_id}/members', headers=auth(admin_token),
                        json={'userId': ana['id'], 'role': 'viewer'}, timeout=15)
    record('Agregar viewer', 'info', add.ok, f'HTTP {add.status_code}')
    # Crear una tarea para probar comentarios.
    created = requests.post(BASE + '/issues', headers=auth(admin_token), json={
        'projectId': private_id, 'title': 'Tarea de seguridad', 'description': '',
        'type': 'task', 'priority': 'medium', 'assigneeId': ana['id'], 'points': 1,
        'labels': []
    }, timeout=15)
    issue_id = None
    if created.ok:
        issue_id = next(i['id'] for i in created.json()['data']['issues'] if i['key'] == created.json()['issueKey'])
    if issue_id:
        viewer_comment_status = requests.post(BASE + f'/issues/{issue_id}/comments', headers=auth(ana_token),
                                              json={'body': 'viewer intenta comentar'}, timeout=15).status_code
        requests.patch(BASE + f'/projects/{private_id}/members/{ana["id"]}', headers=auth(admin_token),
                       json={'role': 'commenter'}, timeout=15)
        commenter_comment_status = requests.post(BASE + f'/issues/{issue_id}/comments', headers=auth(ana_token),
                                                 json={'body': 'commenter comenta'}, timeout=15).status_code
        commenter_move_status = requests.post(BASE + f'/issues/{issue_id}/move', headers=auth(ana_token),
                                              json={'sprintId': None, 'status': 'todo'}, timeout=15).status_code
record('Viewer no puede comentar', 'alta', viewer_comment_status in (401, 403), f'HTTP {viewer_comment_status}')
record('Commenter puede comentar', 'alta', commenter_comment_status in (200, 201), f'HTTP {commenter_comment_status}')
record('Commenter no puede mover/editar', 'alta', commenter_move_status == 403, f'HTTP {commenter_move_status}')

# 9. Upload HTML: debe descargarse como adjunto, no ejecutarse inline.
html = b'<html><script>alert(document.domain)</script></html>'
r = requests.post(BASE + f"/issues/{next(i['id'] for i in admin_data['issues'] if i['projectId'] == project['id'])}/attachments",
                  headers=auth(admin_token), files={'file': ('prueba.html', html, 'text/html')}, timeout=20)
upload_ok = r.status_code == 201
inline = False
if upload_ok:
    aid = r.json()['id']
    dl = requests.get(BASE + f'/attachments/{aid}', headers=auth(admin_token), timeout=15)
    inline = 'inline' in (dl.headers.get('Content-Disposition') or '').lower()
record('HTML bloqueado como adjunto', 'alta', r.status_code == 415,
       f'HTTP {r.status_code}')

# 10. Nombre de archivo con traversal.
r = requests.post(BASE + f"/issues/{next(i['id'] for i in admin_data['issues'] if i['projectId'] == project['id'])}/attachments",
                  headers=auth(admin_token), files={'file': ('../../pwn.txt', b'<h1>x</h1>', 'text/plain')}, timeout=20)
record('Nombre de archivo con path traversal', 'alta', r.status_code == 201 and r.json().get('name') == 'pwn.txt',
       f'HTTP {r.status_code}, name={r.json().get("name") if r.ok else None!r}')

# 11. Límite de tamaño: 11 MB.
big = b'A' * (11 * 1024 * 1024)
r = requests.post(BASE + f"/issues/{next(i['id'] for i in admin_data['issues'] if i['projectId'] == project['id'])}/attachments",
                  headers=auth(admin_token), files={'file': ('grande.bin', big, 'application/octet-stream')}, timeout=30)
record('Adjunto mayor de 10 MB', 'media', r.status_code == 413, f'HTTP {r.status_code}')

# 12. Fórmula CSV en el título.
formula = '=HYPERLINK("http://evil.example","click")'
formula_response = requests.post(BASE + '/issues', headers=auth(admin_token), json={
    'projectId': project['id'], 'title': formula, 'description': '',
    'type': 'task', 'priority': 'low', 'points': 1, 'labels': []
}, timeout=15)
csv = requests.get(BASE + f"/projects/{project['id']}/issues.csv", headers=auth(admin_token), timeout=15).text
formula_raw = ',"' + formula + '"' in csv or ',' + formula + ',' in csv
record('Fórmula CSV neutralizada', 'media', formula_response.ok and not formula_raw, f'tarea={formula_response.status_code}, fórmula_sin_neutralizar={formula_raw}')

# 13. Rate limit: al final para no bloquear las pruebas anteriores.
statuses = []
for _ in range(6):
    rr = requests.post(BASE + '/auth/login', json={
        'email': f'rate-{time.time_ns()}@example.com', 'password': 'incorrecta'
    }, timeout=10)
    statuses.append(rr.status_code)
record('Límite de intentos de login', 'alta', 429 in statuses, 'Intentos: ' + str(statuses))

print('\nRESULTADOS')
for name, severity, state, detail in results:
    print(f'[{state}] ({severity}) {name} — {detail}')
print(f"\n{sum(1 for r in results if r[2] == 'PASA')}/{len(results)} controles pasan")
