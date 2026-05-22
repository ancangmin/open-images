@echo off
:: 强制将当前 CMD 窗口的代码页临时切换为 UTF-8 (65001)，彻底消灭中文字符的字节错位与乱码报错
chcp 65001 > nul
title 正在启动 Tauri 桌面应用...
cd /d "d:\桌面整理\整理_项目\flxt"
echo 正在自动检查 1420 端口是否被残留进程占用...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :1420') do (
    echo 发现占用端口 1420 的进程 (PID: %%a)，正在为您自动释放端口...
    taskkill /f /pid %%a >nul 2>&1
)
echo ====================================================
echo   正在为您启动 Vite 开发服务器并拉起 Tauri 桌面窗口
echo   由于已编译完成，本次启动将非常迅速！
echo ====================================================
npm run tauri dev
pause
