"""Lokale server voor bbops live.

    python serve.py

- http://localhost:8000/fase1/        voor deze computer
- https://<lan-ip>:8443/fase1/        voor de telefoon op hetzelfde wifi

WebGPU werkt alleen in een veilige context. localhost telt als veilig, een
LAN-IP via http niet; daarom de https-poort met een zelfgemaakt certificaat
(.cert/, staat in .gitignore). De telefoon waarschuwt daarvoor één keer:
kies "toch doorgaan".
"""

import http.server
import os
import socket
import ssl
import subprocess
import threading

ROOT = os.path.dirname(os.path.abspath(__file__))
CERT_DIR = os.path.join(ROOT, ".cert")
CERT = os.path.join(CERT_DIR, "cert.pem")
KEY = os.path.join(CERT_DIR, "key.pem")


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def send_head(self):
        # Nooit .cert/, .git/ enzovoort uitserveren: de https-poort staat open op het LAN.
        rel = os.path.relpath(self.translate_path(self.path), ROOT)
        if rel.startswith("..") or any(p.startswith(".") and p != "." for p in rel.split(os.sep)):
            self.send_error(404)
            return None
        return super().send_head()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def ensure_cert(ip):
    if os.path.exists(CERT) and os.path.exists(KEY):
        return
    os.makedirs(CERT_DIR, exist_ok=True)
    subprocess.run(
        ["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "825",
         "-keyout", KEY, "-out", CERT, "-subj", "/CN=bbops-live-dev",
         "-addext", f"subjectAltName=IP:{ip},IP:127.0.0.1,DNS:localhost"],
        check=True, capture_output=True,
    )


def main():
    ip = lan_ip()
    plain = http.server.ThreadingHTTPServer(("0.0.0.0", 8000), Handler)
    threading.Thread(target=plain.serve_forever, daemon=True).start()
    print("deze computer:  http://localhost:8000/fase1/")
    try:
        ensure_cert(ip)
        secure = http.server.ThreadingHTTPServer(("0.0.0.0", 8443), Handler)
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.load_cert_chain(CERT, KEY)
        secure.socket = ctx.wrap_socket(secure.socket, server_side=True)
        print(f"telefoon:       https://{ip}:8443/fase1/")
        secure.serve_forever()
    except (OSError, subprocess.CalledProcessError) as e:
        print("geen https (openssl ontbreekt?):", e)
        threading.Event().wait()


if __name__ == "__main__":
    main()
