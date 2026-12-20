@echo off
setlocal
cd /d "%~dp0.."
if not exist ".run\logs" mkdir ".run\logs"
node scripts\start-knowledge.mjs >> ".run\logs\task.log" 2>&1
