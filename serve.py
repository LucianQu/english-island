#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
英语冒险岛 · 本地服务器
- 固定 MIME（Windows 注册表常把 .js 认成 text/plain，会让 ES Module 加载失败）
- 关闭缓存，改了代码刷新就生效
- 自动挑端口、自动开浏览器
"""
import http.server
import os
import socket
import sys
import threading
import webbrowser

ROOT = os.path.dirname(os.path.abspath(__file__))
BASE_PORT = 8765


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map)
    extensions_map.update({
        '.js': 'text/javascript; charset=utf-8',
        '.mjs': 'text/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.html': 'text/html; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.ico': 'image/x-icon',
    })

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        self.send_header('Access-Control-Allow-Origin', '*')
        super().end_headers()

    def log_message(self, fmt, *args):
        pass


def find_port(start):
    for p in range(start, start + 40):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                s.bind(('127.0.0.1', p))
                return p
            except OSError:
                continue
    return 0


def main():
    port = find_port(BASE_PORT)
    if not port:
        print('找不到可用端口，请检查系统防火墙设置。')
        return 1

    url = f'http://localhost:{port}/'
    httpd = http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler)

    print('=' * 52)
    print('   英语冒险岛 · English Island')
    print('=' * 52)
    print(f'  地址：{url}')
    print('  关闭这个黑窗口即退出游戏服务')
    print('=' * 52)

    threading.Timer(0.9, lambda: webbrowser.open(url)).start()
    if os.environ.get('EI_NO_BROWSER') == '1':
        print('  (跳过自动打开浏览器)')

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print('\n已退出。')
    finally:
        httpd.server_close()
    return 0


if __name__ == '__main__':
    sys.exit(main())
