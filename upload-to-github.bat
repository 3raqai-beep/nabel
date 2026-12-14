@echo off
setlocal enabledelayedexpansion

REM Ensure Windows System32 is in PATH and always run inside the script folder
if defined SystemRoot (
    set "PATH=!SystemRoot!\System32;!SystemRoot!;!PATH!"
)
cd /d "%~dp0"

echo ==================================================
echo   Upload Website to GitHub (Safe Auto-Deployer)
echo ==================================================
echo.

REM 1. Verify or auto-locate Git (even if not in user PATH)
git --version >nul 2>&1
if errorlevel 1 (
    set "FOUND_GIT_DIR="
    if exist "%ProgramFiles%\Git\cmd\git.exe" set "FOUND_GIT_DIR=%ProgramFiles%\Git\cmd"
    if not defined FOUND_GIT_DIR if exist "%ProgramFiles%\Git\bin\git.exe" set "FOUND_GIT_DIR=%ProgramFiles%\Git\bin"
    if not defined FOUND_GIT_DIR if exist "%ProgramFiles(x86)%\Git\cmd\git.exe" set "FOUND_GIT_DIR=%ProgramFiles(x86)%\Git\cmd"
    if not defined FOUND_GIT_DIR if exist "%LocalAppData%\Programs\Git\cmd\git.exe" set "FOUND_GIT_DIR=%LocalAppData%\Programs\Git\cmd"
    if not defined FOUND_GIT_DIR if exist "C:\Git\cmd\git.exe" set "FOUND_GIT_DIR=C:\Git\cmd"

    if defined FOUND_GIT_DIR (
        set "PATH=!FOUND_GIT_DIR!;!PATH!"
    )
)

git --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Git is not installed on this computer ^(or not in PATH^).
    echo.
    echo Please download and install Git for Windows from:
    echo   https://git-scm.com/download/win
    echo.
    echo Keep all default options during setup, then run this file again.
    pause
    exit /b 1
)

REM 2. Initialize Git repository if missing
if not exist ".git" (
    echo [1/6] Initializing local Git repository...
    git init
    if errorlevel 1 (
        echo [ERROR] Failed to initialize Git repository.
        pause
        exit /b 1
    )
) else (
    echo [1/6] Local Git repository detected.
)

git config core.quotepath false >nul 2>&1

REM 3. Ensure Git user identity is configured
for /f "delims=" %%A in ('git config user.name 2^>nul') do set "GIT_USER=%%A"
if not defined GIT_USER (
    echo.
    set /p "INPUT_NAME=Enter your name for Git commits (e.g. Nabeel Al-Khafaji): "
    if "!INPUT_NAME!"=="" set "INPUT_NAME=Nabeel Al-Khafaji"
    git config user.name "!INPUT_NAME!"
)

for /f "delims=" %%A in ('git config user.email 2^>nul') do set "GIT_EMAIL=%%A"
if not defined GIT_EMAIL (
    set /p "INPUT_EMAIL=Enter your GitHub email (default 3raq.ai@gmail.com): "
    if "!INPUT_EMAIL!"=="" set "INPUT_EMAIL=3raq.ai@gmail.com"
    git config user.email "!INPUT_EMAIL!"
)

REM 4. Untrack ignored heavy/private paths if ever staged earlier
git rm -r --cached node_modules dist build .aistudio >nul 2>&1
git rm --cached .env >nul 2>&1

echo.
echo [2/6] Staging website files safely...
git add -A
if errorlevel 1 (
    echo [ERROR] Failed while staging files.
    pause
    exit /b 1
)

REM 5. Commit only if there are staged changes or no commits yet
git rev-parse --verify HEAD >nul 2>&1
if errorlevel 1 (
    set "NEED_COMMIT=1"
) else (
    git diff --cached --quiet
    if errorlevel 1 (
        set "NEED_COMMIT=1"
    ) else (
        set "NEED_COMMIT=0"
    )
)

if "!NEED_COMMIT!"=="1" (
    echo [3/6] Creating commit...
    set "COMMIT_MSG=Deploy portfolio website"
    set /p "USER_MSG=Enter commit message (press Enter for default): "
    if not "!USER_MSG!"=="" set "COMMIT_MSG=!USER_MSG!"
    git commit -m "!COMMIT_MSG!"
    if errorlevel 1 (
        echo [ERROR] Commit failed.
        pause
        exit /b 1
    )
) else (
    echo [3/6] No new local changes to commit.
)

REM Ensure branch is named main
git branch -M main

REM 6. Configure GitHub remote URL
set "DEFAULT_REMOTE=https://github.com/3raqai-beep/nabel.git"
set "CURRENT_REMOTE="
for /f "delims=" %%R in ('git remote get-url origin 2^>nul') do set "CURRENT_REMOTE=%%R"

if /i "!CURRENT_REMOTE!"=="https://github.com/3raqai-beep/n-bel.git" (
    git remote set-url origin "!DEFAULT_REMOTE!"
    set "CURRENT_REMOTE=!DEFAULT_REMOTE!"
)

echo.
if defined CURRENT_REMOTE (
    echo [4/6] Current GitHub remote: !CURRENT_REMOTE!
    set /p "NEW_REMOTE=Press Enter to keep this URL, or paste another GitHub repo URL: "
    if not "!NEW_REMOTE!"=="" (
        git remote set-url origin "!NEW_REMOTE!"
    )
) else (
    echo [4/6] Default GitHub repo: !DEFAULT_REMOTE!
    set /p "NEW_REMOTE=Press Enter to use default URL, or paste another URL: "
    if "!NEW_REMOTE!"=="" set "NEW_REMOTE=!DEFAULT_REMOTE!"
    git remote add origin "!NEW_REMOTE!"
)

echo.
echo [5/6] Pushing to GitHub (branch: main)...
echo Note: If a login window opens, sign in to GitHub or use a Personal Access Token.
echo.

git push -u origin main
if errorlevel 1 (
    echo.
    echo [INFO] Previous version detected on GitHub. Replacing it cleanly with the new update...
    git push -u --force origin main
    if errorlevel 1 (
        echo.
        echo [ERROR] Push to GitHub failed. Please check your GitHub login or repository URL.
        pause
        exit /b 1
    )
)

echo.
echo [6/6] SUCCESS - Previous version replaced and updated website uploaded to GitHub.
echo ==================================================
pause
exit /b 0
