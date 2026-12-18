"""정적 파일 서버: python3 serve.py <포트> <폴더>

python -m http.server는 동시 요청이 몰리면 연결을 끊는다(ERR_CONNECTION_RESET). 점검 스크립트는 탭을 여러 개 동시에 열므로
스레드와 큰 대기열을 쓰고, 캐시를 막아 고친 파일이 바로 보이게 한다.
"""
import functools
import http.server
import sys


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256
    daemon_threads = True


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("사용법: python3 serve.py <포트> <폴더>")
    Server(("127.0.0.1", int(sys.argv[1])), functools.partial(Handler, directory=sys.argv[2])).serve_forever()
