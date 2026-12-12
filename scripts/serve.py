"""Local preview server for the site.

Serves the repo with caching turned off, so every reload (on your laptop or your phone)
shows the latest files instead of an old saved copy.

    python3 scripts/serve.py            # http://localhost:8787
    python3 scripts/serve.py --phone    # also reachable from your phone on the same Wi-Fi

Stop it with Ctrl+C.
"""
import argparse
import functools
import http.server
import os
import socket
import socketserver

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, max-age=0")
        super().end_headers()

    def log_message(self, fmt, *args):
        pass  # keep the terminal quiet


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))  # no packet is sent; this just picks the Wi-Fi interface
        return s.getsockname()[0]
    except OSError:
        return None
    finally:
        s.close()


def main():
    parser = argparse.ArgumentParser(description="Preview the site locally with caching off.")
    parser.add_argument("--port", type=int, default=8787)
    parser.add_argument("--phone", action="store_true", help="allow devices on your Wi-Fi to connect")
    args = parser.parse_args()

    host = "0.0.0.0" if args.phone else "127.0.0.1"
    handler = functools.partial(NoCacheHandler, directory=ROOT)
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer((host, args.port), handler) as httpd:
        print(f"Site:  http://localhost:{args.port}")
        if args.phone:
            ip = lan_ip()
            print(f"Phone: http://{ip}:{args.port}" if ip else "Phone: couldn't find this Mac's Wi-Fi address")
            print("If macOS asks whether Python may accept incoming connections, click Allow.")
        print("Caching is off, so a normal reload always shows the latest files. Ctrl+C to stop.")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print()


if __name__ == "__main__":
    main()
