@echo off
chcp 65001 >nul
title 英语冒险岛 English Island
cd /d "%~dp0"

python --version >nul 2>nul
if not errorlevel 1 goto runpy
py -3 --version >nul 2>nul
if not errorlevel 1 goto runpy3
goto nopy

:runpy
echo 正在启动英语冒险岛...
python serve.py
goto end

:runpy3
echo 正在启动英语冒险岛...
py -3 serve.py
goto end

:nopy
echo.
echo   [!] 没有找到 Python。
echo.
echo   请先安装 Python 3，安装时勾选 Add Python to PATH：
echo   https://www.python.org/downloads/
echo.
echo   或者把整个 english-island 文件夹用 VS Code 的 Live Server 打开。
echo.
pause
exit /b 1

:end
pause
