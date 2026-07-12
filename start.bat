:: TransitOps Quick Start Script (Windows)
:: Run this file as Administrator or just follow the commands

@echo off
echo =================================================
echo  TransitOps - Quick Start Guide
echo =================================================
echo.
echo STEP 1: Make sure Docker Desktop is running first!
echo Press any key when Docker Desktop is running...
pause

echo.
echo Starting PostgreSQL container...
docker run -d --name transitops-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=transitops -p 5432:5432 postgres:16
echo PostgreSQL started!

echo.
echo Waiting 3 seconds for DB to be ready...
timeout /t 3

echo.
echo Running database migrations...
cd /d "%~dp0server"
call npx prisma migrate dev --name init --skip-seed

echo.
echo Seeding database with sample data...
call npm run seed

echo.
echo =================================================
echo  Database ready! Now start the servers:
echo =================================================
echo.
echo Open Terminal 1 and run:
echo   cd transitops\server
echo   npm run dev
echo.
echo Open Terminal 2 and run:
echo   cd transitops\client
echo   npm run dev
echo.
echo Then open: http://localhost:5173
echo.
echo Demo login: fleet@transitops.com / password123
echo =================================================
pause
