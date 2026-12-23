# Atrium Hybrid Desktop App (WPF + WebView2)

Runs your exact React + TypeScript UI (`src/`) as a native Windows app with **100% online + 100% offline hybrid sync** against the same Supabase database and Railway API.

## One-Time Setup
1. Copy `.env.desktop.example` → `.env.desktop` at the repo root and fill in:
   - `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY`
   - `VITE_API_BASE_URL` (your live Railway HTTPS URL)
   - `VITE_PUBLIC_APP_ORIGIN` (same public web URL for emails, QR codes, and tracking links)
2. In **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**, add:
   - `https://app.local`
   - `https://app.local/*`
3. Build the desktop React bundle from the repo root:
   ```powershell
   npm run build:desktop
   ```

## Visual Studio 2022 Guide (Click Icon → Run)
1. Open **Visual Studio 2022** (Community).
2. Click **Open a project or solution**.
3. Open: **`d:\and\atriumwebapp\desktop\Atrium.Desktop.sln`**.
4. Wait a few seconds for NuGet to restore `Microsoft.Web.WebView2` (or right-click the solution → **Restore NuGet Packages**).
5. Right-click **`Atrium.Desktop`** → **Set as Startup Project**.
6. Set the top toolbar to **`Debug`** / **`Any CPU`**.
7. Press **`F5`** (or click **▶ Atrium.Desktop**). `F12` opens DevTools in `Debug` mode.

## One-Command Publish + Branded Installer
From the repo root in PowerShell:
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File desktop\scripts\build-desktop.ps1
```
Output: **`desktop\release\AtriumSetup-win-x64.exe`** (custom Atrium-branded per-user setup & uninstaller with WebView2 Runtime detection).

## Security Notes
- Never put server secrets (`SUPABASE_SERVICE_ROLE_KEY`, `AUTOID_SIGNING_SECRET`, etc.) in `.env.desktop`.
- Release builds disable DevTools, browser reload/inspect keys, and default context menus.
- Sign `Atrium.Desktop.exe` and `AtriumSetup-win-x64.exe` with an Authenticode certificate before public distribution.
