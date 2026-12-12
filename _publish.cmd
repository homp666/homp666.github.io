@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
set "PATH=%ProgramFiles%\Git\cmd;%ProgramFiles%\GitHub CLI;%PATH%"
set "GH_HOST=github.com"
set "GH_PAGER=cat"
set "repo=homp666/homp-portfolio"
set "site=https://homp666.github.io/homp-portfolio/"
echo Publishing main to https://github.com/%repo%
git rev-parse --verify main >nul || goto failed
gh auth status --hostname github.com >nul 2>&1
if errorlevel 1 (
  if /i "%~1"=="--signed-in" goto failed
  gh auth login --hostname github.com --git-protocol https --web || goto failed
)
gh api user --jq .login | findstr /x /i "homp666" >nul
if errorlevel 1 (
  echo Please sign in to GitHub CLI as homp666 and try again.
  goto failed
)

git remote get-url origin >nul 2>&1
if errorlevel 1 (
  gh repo create "%repo%" --public --source=. --remote=origin || goto failed
)
git remote get-url --push origin | findstr /i /x /l /c:"https://github.com/%repo%.git" /c:"https://github.com/%repo%" >nul
if errorlevel 1 (
  echo Unexpected origin. Expected https://github.com/%repo%.git
  goto failed
)
git -c credential.helper= -c "credential.helper=!gh auth git-credential" push -u origin main || goto failed

gh api "repos/%repo%/pages" --silent 2>nul
if errorlevel 1 (
  gh api -X POST "repos/%repo%/pages" -f "source[branch]=main" -f "source[path]=/" --silent || goto failed
)
echo GitHub Pages is configured. The first build can take a few minutes.
echo %site%
if /i not "%~1"=="--signed-in" pause
exit /b 0

:failed
echo Publication incomplete. Check GitHub CLI authentication and the messages above.
if /i not "%~1"=="--signed-in" pause
exit /b 1
