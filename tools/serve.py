"""Локальний перегляд: python tools/serve.py → http://localhost:8123 (без кешу)."""
import functools, http.server, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json'}

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *a): pass


http.server.ThreadingHTTPServer(('127.0.0.1', 8123), functools.partial(H, directory=ROOT)).serve_forever()
