@echo off
rem Fetch Taiwan lottery results from this PC (Taiwan IP), commit and push. GitHub Actions then publishes.
rem GitHub Actions is blocked by the official site (403), so run this by hand once in a while.
cd /d "%~dp0"

echo [1/5] git pull
git pull --rebase
if errorlevel 1 goto fail

echo [2/5] fetch official results
node tools/fetch_latest.mjs
if errorlevel 1 goto fail

echo [3/5] rebuild data and validate
python tools/build_json.py
if errorlevel 1 goto fail
node tools/stamp_meta.mjs
node tools/check_data.mjs
if errorlevel 1 goto fail
node tools/test_engine.mjs
if errorlevel 1 goto fail

git status --porcelain data history | findstr . >nul
if errorlevel 1 (
  echo No new data. Done.
  goto end
)

echo [4/5] commit and push
git add data history
git commit -m "Data update (local PC)"
git pull --rebase
git push
if errorlevel 1 goto fail

echo [5/5] trigger publish
gh workflow run pages.yml
echo Done.
goto end

:fail
echo.
echo FAILED. Nothing was published. Scroll up to see the reason.

:end
rem pass "nopause" as the first argument to run unattended (e.g. from the shutdown backup)
if /i not "%~1"=="nopause" pause
