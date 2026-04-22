"""
Editor Textual Ultra Pro Max 7.0
Servidor HTTP local — serve os arquivos estáticos da pasta frontend/
"""

import http.server
import socketserver
import os
import webbrowser
from pathlib import Path

# ─── Configuração ───────────────────────────────────────────────────────────────

PORT = 7080
HOST = "localhost"

# Caminho absoluto para a pasta frontend (um nível acima de backend/)
FRONTEND_DIR = Path(__file__).parent.parent / "frontend"


class SilentHTTPHandler(http.server.SimpleHTTPRequestHandler):
    """Handler que serve arquivos estáticos sem logar cada requisição."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(FRONTEND_DIR), **kwargs)

    def log_message(self, format, *args):
        # Suprime log de cada requisição; mantém apenas erros
        if args and str(args[1]).startswith(("4", "5")):
            super().log_message(format, *args)


# ─── Inicialização ───────────────────────────────────────────────────────────────

def main():
    url = f"http://{HOST}:{PORT}"

    with socketserver.TCPServer((HOST, PORT), SilentHTTPHandler) as httpd:
        httpd.allow_reuse_address = True
        print("=" * 50)
        print("  Editor Textual Ultra Pro Max 7.0")
        print("=" * 50)
        print(f"  Servidor rodando em: {url}")
        print(f"  Servindo pasta:      {FRONTEND_DIR}")
        print("  Pressione Ctrl+C para encerrar.")
        print("=" * 50)

        # Abre o navegador automaticamente
        webbrowser.open(url)

        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n  Servidor encerrado.")


if __name__ == "__main__":
    main()
