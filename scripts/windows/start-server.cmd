@echo off
rem Runs the production build of Hotel Access Audit on http://localhost:3000
rem Build first after every update:  npm run build
rem Register to start with Windows (see README > Running in production).
cd /d "%~dp0..\.."
call npm run start -- -p 3000 -H 127.0.0.1 >> logs\server.log 2>&1
