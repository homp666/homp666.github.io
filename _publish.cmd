@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
set "PATH=%ProgramFiles%\Git\cmd;%ProgramFiles%\GitHub CLI;%PATH%"
set "GH_HOST=github.com"
set "GH_PAGER=cat"
set "repo=homp666/homp666.github.io"
set "site=https://homp666.github.io/"
echo Publishing main to https://github.com/%repo%
git rev-parse --verify main >nul || goto failed
gh auth status --hostname github.com >nul 2>&1
if errorlevel 1 (
  if /i "%~1"=="--signed-in" goto failed
  echo Sign in as homp666 at https://github.com/login/device using the code below.
  echo Click Continue, then Authorize GitHub CLI. Keep this window open.
  gh auth login --hostname github.com --git-protocol https --web --clipboard=false <nul || goto failed
)
set "account="
for /f "delims=" %%A in ('gh api user --jq .login') do set "account=%%A"
if /i not "%account%"=="homp666" (
  echo Please sign in to GitHub CLI as homp666 and try again.
  goto failed
)

git remote get-url origin >nul 2>&1
if errorlevel 1 (
  gh repo create "%repo%" --public --source=. --remote=origin || goto failed
)
set "destination="
for /f "delims=" %%R in ('git remote get-url --push origin') do set "destination=%%R"
if /i not "%destination%"=="https://github.com/%repo%.git" if /i not "%destination%"=="https://github.com/%repo%" (
  echo Unexpected origin. Expected https://github.com/%repo%.git
  goto failed
)
git -c credential.helper= -c "credential.helper=!gh auth git-credential" push -u origin main || goto failed

rem GitHub automatically enables Pages for a public username.github.io repository.
rem Allow time for the Pages endpoint to become available after the first push.
for /l %%i in (1,1,6) do (
  gh api "repos/%repo%/pages" --silent 2>nul
  if not errorlevel 1 goto configured
  powershell.exe -NoProfile -Command "Start-Sleep -Seconds 3"
)
gh api -X POST "repos/%repo%/pages" -f "source[branch]=main" -f "source[path]=/" --silent
if errorlevel 1 gh api "repos/%repo%/pages" --silent || goto failed

:configured
echo GitHub Pages is configured. Waiting for the portfolio to go live...
for /l %%i in (1,1,20) do (
  curl.exe -fsSL --max-time 8 "%site%" 2>nul | findstr /l /c:"github.com/homp666" >nul
  if not errorlevel 1 goto live
  powershell.exe -NoProfile -Command "Start-Sleep -Seconds 6"
)
echo Site not verified yet. Check https://github.com/%repo%/settings/pages
goto failed

:live
echo Your public portfolio is live:
echo %site%
if /i not "%~1"=="--signed-in" pause
exit /b 0

:failed
echo Publication incomplete. Check GitHub CLI authentication and the messages above.
if /i not "%~1"=="--signed-in" pause
exit /b 1
