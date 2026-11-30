#!/usr/bin/env python3
"""Envía una alerta de Tum usando el SMTP configurado en /opt/tum/.env."""
import smtplib
import ssl
import sys
from email.message import EmailMessage
from pathlib import Path


def load(path: str) -> dict[str, str]:
    values: dict[str, str] = {}
    for line in Path(path).read_text().splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            key, value = line.split("=", 1)
            values[key.strip()] = value.strip()
    return values


env = load("/opt/tum/.env")
secrets = load("/opt/tum/.secrets")
host = env.get("SPRING_MAIL_HOST", "")
port = int(env.get("SPRING_MAIL_PORT", "587"))
username = env.get("SPRING_MAIL_USERNAME", "")
password = env.get("SPRING_MAIL_PASSWORD", "")
sender = env.get("MAIL_FROM") or username
recipient = secrets.get("ADMIN_EMAIL", "")

if not host or not username or not password or not recipient:
    print("SMTP o destinatario incompletos", file=sys.stderr)
    raise SystemExit(1)

subject = sys.argv[1] if len(sys.argv) > 1 else "Alerta de Tum"
body = sys.argv[2] if len(sys.argv) > 2 else "Tum requiere atención."

message = EmailMessage()
message["From"] = sender
message["To"] = recipient
message["Subject"] = subject
message.set_content(body)

context = ssl.create_default_context()
with smtplib.SMTP(host, port, timeout=15) as smtp:
    smtp.ehlo()
    smtp.starttls(context=context)
    smtp.login(username, password)
    smtp.send_message(message)

print("alerta enviada")
