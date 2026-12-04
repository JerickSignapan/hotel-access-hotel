@echo off
rem Nightly backup + retention clean-up (see README > Backups).
cd /d "%~dp0..\.."
call npm run db:backup >> logs\backup.log 2>&1
